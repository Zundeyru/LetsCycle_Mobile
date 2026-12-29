// Edge Function check-payment (WAJIB login): tombol "Cek status pembayaran" — bertanya langsung ke Midtrans
// untuk berjaga-jaga bila webhook terlambat. Hanya untuk pembeli pesanan itu.
// Deploy: npx supabase functions deploy check-payment
import { corsHeaders, json, midtransStatus, serverKeyFor, type PaymentEnvironment } from '../_shared/midtrans.ts';
import { adminClient, callerFrom } from '../_shared/supabaseAdmin.ts';

declare const Deno: { serve(handler: (req: Request) => Response | Promise<Response>): void };

interface PaymentRow {
  midtrans_order_id: string;
  status: string;
  environment: PaymentEnvironment;
  qr_url: string | null;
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

  const { data, error } = await admin.rpc('payment_latest_for_buyer', { p_order_id: orderId, p_buyer: user.id });
  const payment = data as PaymentRow | null;
  if (error || !payment?.midtrans_order_id) return json({ error: 'Belum ada pembayaran untuk pesanan ini.' }, 404);

  if (payment.status === 'pending' && payment.qr_url && serverKeyFor(payment.environment)) {
    const status = await midtransStatus(payment.environment, payment.midtrans_order_id).catch(() => null);
    if (status?.transaction_status) {
      await admin.rpc('payment_apply_status', {
        p_midtrans_order_id: payment.midtrans_order_id,
        p_transaction_status: status.transaction_status,
        p_fraud_status: status.fraud_status ?? null,
        p_gross_amount: Number(status.gross_amount),
        p_environment: payment.environment,
        p_payload: status,
      });
    }
  }
  const { data: latest } = await admin.rpc('payment_latest_for_buyer', { p_order_id: orderId, p_buyer: user.id });
  const { data: order } = await admin.from('orders').select('status').eq('id', orderId).maybeSingle<{ status: string }>();
  return json({ payment_status: (latest as PaymentRow | null)?.status ?? payment.status, order_status: order?.status ?? null });
});
