// Logika Midtrans Core API bersama (Fase 3). Bagian murni (tanpa Deno.env / fetch) diuji dengan Node.
// Sumber: docs.midtrans.com — Charge QRIS (/v2/charge), Get Status (/v2/{order_id}/status), HTTP notification.
// Kunci HANYA dari secret Edge Function; tidak pernah dari aplikasi.

export type PaymentEnvironment = 'sandbox' | 'production';

export function midtransBaseUrl(env: PaymentEnvironment): string {
  return env === 'production' ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
}

/** Authorization: Basic base64(server_key + ":") (username = server key, password kosong). */
export function basicAuth(serverKey: string): string {
  return `Basic ${btoa(`${serverKey}:`)}`;
}

/** Badan charge QRIS. Nominal SELALU dari database (payment_begin), bukan dari aplikasi. */
export function qrisChargeBody(midtransOrderId: string, amount: number, expiryMinutes: number) {
  return {
    payment_type: 'qris',
    transaction_details: { order_id: midtransOrderId, gross_amount: amount },
    qris: { acquirer: 'gopay' },
    custom_expiry: { expiry_duration: Math.max(1, Math.floor(expiryMinutes)), unit: 'minute' },
  };
}

interface ChargeResponse {
  status_code?: string;
  transaction_id?: string;
  actions?: { name?: string; method?: string; url?: string }[];
}

/** URL gambar QR dari respons charge (`actions[].name === 'generate-qr-code'`). Null = charge gagal. */
export function qrUrlFromCharge(response: ChargeResponse): string | null {
  if (response.status_code !== '201') return null;
  const action = (response.actions ?? []).find((item) => item.name === 'generate-qr-code') ?? (response.actions ?? []).find((item) => item.name === 'generate-qr-code-v2');
  return action?.url && /^https:\/\//.test(action.url) ? action.url : null;
}

/** Teks yang ditandatangani Midtrans: order_id + status_code + gross_amount + kunci (gross_amount apa adanya, mis. "60000.00"). */
export function signatureInput(orderId: string, statusCode: string, grossAmount: string, key: string): string {
  return `${orderId}${statusCode}${grossAmount}${key}`;
}

export async function sha512Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-512', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Perbandingan waktu-konstan (panjang & isi), agar tanda tangan tidak bisa ditebak lewat waktu respons. */
export function safeEqual(a: string, b: string): boolean {
  const left = new TextEncoder().encode(a.toLowerCase());
  const right = new TextEncoder().encode(b.toLowerCase());
  let diff = left.length ^ right.length;
  for (let index = 0; index < Math.max(left.length, right.length); index++) diff |= (left[index] ?? 0) ^ (right[index] ?? 0);
  return diff === 0;
}

export interface NotificationPayload {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
}

/** Tanda tangan notifikasi valid untuk salah satu kunci (Signature Secret Key; Server Key untuk akun lama). */
export async function verifySignature(payload: NotificationPayload, keys: string[]): Promise<boolean> {
  if (!payload.order_id || !payload.status_code || !payload.gross_amount || !payload.signature_key) return false;
  for (const key of keys.filter(Boolean)) {
    const expected = await sha512Hex(signatureInput(payload.order_id, payload.status_code, payload.gross_amount, key));
    if (safeEqual(expected, payload.signature_key)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------------------------------
// Bagian yang memakai Deno.env & jaringan (tidak dipakai saat uji Node).
// ---------------------------------------------------------------------------------------------------
declare const Deno: { env: { get(name: string): string | undefined } };

export function serverKeyFor(env: PaymentEnvironment): string {
  return Deno.env.get(env === 'production' ? 'MIDTRANS_SERVER_KEY_PRODUCTION' : 'MIDTRANS_SERVER_KEY_SANDBOX') ?? '';
}

/** Kunci untuk memeriksa notifikasi: Signature Secret Key (MAP > Settings > Access Keys), cadangan Server Key. */
export function signatureKeysFor(env: PaymentEnvironment): string[] {
  const signature = Deno.env.get(env === 'production' ? 'MIDTRANS_SIGNATURE_KEY_PRODUCTION' : 'MIDTRANS_SIGNATURE_KEY_SANDBOX') ?? '';
  return [signature, serverKeyFor(env)];
}

export async function midtransCharge(env: PaymentEnvironment, body: unknown): Promise<ChargeResponse & Record<string, unknown>> {
  const response = await fetch(`${midtransBaseUrl(env)}/v2/charge`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: basicAuth(serverKeyFor(env)) },
    body: JSON.stringify(body),
  });
  return (await response.json()) as ChargeResponse & Record<string, unknown>;
}

export interface StatusResponse {
  status_code?: string;
  order_id?: string;
  transaction_status?: string;
  fraud_status?: string;
  gross_amount?: string;
}

/** Status langsung dari Midtrans: sumber kebenaran (dipakai webhook & "Cek status pembayaran"). */
export async function midtransStatus(env: PaymentEnvironment, midtransOrderId: string): Promise<StatusResponse> {
  const response = await fetch(`${midtransBaseUrl(env)}/v2/${encodeURIComponent(midtransOrderId)}/status`, {
    headers: { Accept: 'application/json', Authorization: basicAuth(serverKeyFor(env)) },
  });
  return (await response.json()) as StatusResponse;
}

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}
