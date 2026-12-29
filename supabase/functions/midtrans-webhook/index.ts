// Edge Function midtrans-webhook (TANPA JWT: dipanggil server Midtrans).
// Deploy: npx supabase functions deploy midtrans-webhook --no-verify-jwt
// 1) Tanda tangan notifikasi diperiksa (SHA-512). Salah -> 401, tidak ada yang berubah.
// 2) Status TIDAK diambil dari isi notifikasi: ditanyakan ulang ke Status API Midtrans (sumber kebenaran),
//    lalu payment_apply_status (idempoten; aman untuk notifikasi ganda / tidak berurutan).
import { midtransStatus, signatureKeysFor, verifySignature, type NotificationPayload, type PaymentEnvironment } from '../_shared/midtrans.ts';
import { adminClient } from '../_shared/supabaseAdmin.ts';

declare const Deno: { serve(handler: (req: Request) => Response | Promise<Response>): void };

const text = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/plain' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return text('Method not allowed', 405);
  const payload = (await req.json().catch(() => null)) as (NotificationPayload & Record<string, unknown>) | null;
  if (!payload?.order_id) return text('Bad request', 400);

  const admin = adminClient();
  const { data: payment, error: lookupError } = await admin
    .from('payments')
    .select('environment')
    .eq('midtrans_order_id', payload.order_id)
    .maybeSingle<{ environment: PaymentEnvironment }>();
  // Database bermasalah: 500 agar Midtrans mengirim ulang notifikasi (jangan dianggap "tidak dikenal").
  if (lookupError) {
    console.error('Gagal mencari pembayaran:', lookupError.message);
    return text('Error', 500);
  }
  // Pembayaran tidak dikenal (mis. notifikasi uji dari dashboard): jawab 200 agar Midtrans tidak mengulang terus.
  if (!payment) return text('OK');

  if (!(await verifySignature(payload, signatureKeysFor(payment.environment)))) {
    console.warn('Notifikasi Midtrans ditolak: tanda tangan tidak valid untuk', payload.order_id);
    return text('Invalid signature', 401);
  }

  const status = await midtransStatus(payment.environment, payload.order_id);
  if (!status.transaction_status) {
    console.error('Status API Midtrans tidak memberi status untuk', payload.order_id, status.status_code);
    return text('Status unavailable', 503); // Midtrans akan mencoba lagi.
  }
  const { data: outcome, error } = await admin.rpc('payment_apply_status', {
    p_midtrans_order_id: payload.order_id,
    p_transaction_status: status.transaction_status,
    p_fraud_status: status.fraud_status ?? null,
    p_gross_amount: Number(status.gross_amount),
    p_environment: payment.environment,
    p_payload: status,
  });
  if (error) {
    console.error('payment_apply_status gagal:', error.message);
    return text('Error', 500);
  }
  console.log('Notifikasi Midtrans', payload.order_id, '->', outcome);
  return text('OK');
});
