// Edge Function create-qris (WAJIB login). Membuat / mengembalikan QRIS untuk satu pesanan milik pemanggil.
// Nominal & batas waktu diambil dari DATABASE (payment_begin), bukan dari aplikasi.
// Deploy: npx supabase functions deploy create-qris
import { corsHeaders, json, midtransCharge, qrisChargeBody, qrUrlFromCharge, serverKeyFor, type PaymentEnvironment } from '../_shared/midtrans.ts';
import { adminClient, callerFrom } from '../_shared/supabaseAdmin.ts';

declare const Deno: { serve(handler: (req: Request) => Response | Promise<Response>): void };

interface BeginResult {
  error?: string;
  message?: string;
  reuse: boolean;
  payment_id: number;
  midtrans_order_id: string;
  amount: number;
  qr_url?: string;
  expires_at: string;
  environment: PaymentEnvironment;
  order_code: string;
  expiry_minutes?: number;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Metode tidak didukung.' }, 405);

  const admin = adminClient();
  const user = await callerFrom(req, admin);
  if (!user) return json({ error: 'Silakan masuk terlebih dahulu.' }, 401);

  const body = (await req.json().catch(() => ({}))) as { order_id?: unknown };
  const orderId = Number(body.order_id);
  if (!Number.isInteger(orderId) || orderId <= 0) return json({ error: 'Pesanan tidak valid.' }, 400);

  const { data, error } = await admin.rpc('payment_begin', { p_order_id: orderId, p_buyer: user.id });
  if (error) return json({ error: error.message }, 400);
  const begin = data as BeginResult;
  if (begin.error) return json({ error: begin.message ?? 'Pesanan tidak bisa dibayar.' }, 409);

  const result = (qrUrl: string) => ({
    order_code: begin.order_code,
    midtrans_order_id: begin.midtrans_order_id,
    amount: begin.amount,
    qr_url: qrUrl,
    expires_at: begin.expires_at,
    environment: begin.environment,
  });
  if (begin.reuse && begin.qr_url) return json(result(begin.qr_url));

  if (!serverKeyFor(begin.environment)) {
    await admin.rpc('payment_attach', { p_payment_id: begin.payment_id, p_qr_url: null, p_transaction_id: null });
    return json({ error: 'Pembayaran QRIS belum dikonfigurasi di server. Hubungi admin LetCycle.' }, 503);
  }

  let charge: Awaited<ReturnType<typeof midtransCharge>>;
  try {
    charge = await midtransCharge(begin.environment, qrisChargeBody(begin.midtrans_order_id, begin.amount, begin.expiry_minutes ?? 15));
  } catch (chargeError) {
    console.error('Charge Midtrans gagal (jaringan):', chargeError instanceof Error ? chargeError.message : 'unknown');
    await admin.rpc('payment_attach', { p_payment_id: begin.payment_id, p_qr_url: null, p_transaction_id: null });
    return json({ error: 'Layanan pembayaran sedang bermasalah. Silakan coba kembali.' }, 502);
  }
  const qrUrl = qrUrlFromCharge(charge);
  if (!qrUrl) {
    // Tanpa kunci/token di log: cukup kode status dari Midtrans.
    console.error('Charge Midtrans ditolak:', charge.status_code, charge.status_message);
    await admin.rpc('payment_attach', { p_payment_id: begin.payment_id, p_qr_url: null, p_transaction_id: null });
    return json({ error: 'QRIS belum bisa dibuat. Silakan coba kembali.' }, 502);
  }
  await admin.rpc('payment_attach', { p_payment_id: begin.payment_id, p_qr_url: qrUrl, p_transaction_id: charge.transaction_id ?? null });
  return json(result(qrUrl));
});
