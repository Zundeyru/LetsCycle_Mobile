// Supabase Edge Function: send-push (Week 11, diperbarui 29 Des 2026).
// Dipanggil trigger public.notifications_push (pg_net) dengan { notification_id } + header rahasia,
// atau oleh admin_check_push_receipts() dengan { check_receipts: true }.
// service_role hanya dipakai DI SINI (server), tidak pernah ada di aplikasi.
//
// Setiap kiriman dicatat di public.push_deliveries (hanya admin yang membaca):
//   no_tokens / request_error / ticket_error / ticket_ok -> setelah ≥ 15 menit receipt Expo -> receipt_ok / receipt_error.
// Tiket "ok" BUKAN bukti sampai ke HP (dokumentasi Expo): itu hanya berarti Expo menerima pesannya.
// Log tidak memuat token lengkap (hanya tokenHint, mis. "…ghijkl").
//
// Deploy:  npx supabase functions deploy send-push --no-verify-jwt
// Secret:  npx supabase secrets set SEND_PUSH_SECRET=<sama dengan vault send_push_secret>
//          (opsional) EXPO_ACCESS_TOKEN=<token Expo bila "Enhanced push security" aktif>
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import {
  baseTarget,
  buildMessages,
  chunk,
  deadTokens,
  deliveriesFromTickets,
  receiptUpdates,
  tokenHint,
  tokensFor,
  type DeliveryRow,
  type ExpoReceipt,
  type ExpoTicket,
  type NotificationRow,
  type TokenRow,
} from './core.ts';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
/** Expo: periksa receipt ±15 menit setelah kirim; receipt dihapus setelah 24 jam. */
const RECEIPT_DELAY_MINUTES = 15;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Bandingkan rahasia tanpa membocorkan panjang/isi lewat waktu respons. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function expoHeaders(): Record<string, string> {
  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  return {
    Accept: 'application/json',
    'Accept-Encoding': 'gzip, deflate',
    'Content-Type': 'application/json',
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };
}

async function record(supabase: SupabaseClient, rows: DeliveryRow[]) {
  if (rows.length === 0) return;
  const { error } = await supabase.from('push_deliveries').insert(rows);
  if (error) console.error('push_deliveries gagal ditulis:', error.message);
}

/** Ambil receipt untuk tiket "ok" yang sudah ≥ 15 menit dan < 24 jam, lalu perbarui push_deliveries. */
async function checkReceipts(supabase: SupabaseClient): Promise<{ checked: number; errors: number }> {
  const now = Date.now();
  const { data: pending, error } = await supabase
    .from('push_deliveries')
    .select('id, ticket_id')
    .eq('status', 'ticket_ok')
    .not('ticket_id', 'is', null)
    .lt('created_at', new Date(now - RECEIPT_DELAY_MINUTES * 60_000).toISOString())
    .gt('created_at', new Date(now - 24 * 60 * 60_000).toISOString())
    .limit(1000);
  if (error || !pending?.length) return { checked: 0, errors: 0 };

  const ids = pending.map((row) => row.ticket_id as string);
  const response = await fetch(EXPO_RECEIPTS_URL, { method: 'POST', headers: expoHeaders(), body: JSON.stringify({ ids }) });
  if (!response.ok) {
    console.error('Receipt Expo gagal diambil:', response.status, (await response.text()).slice(0, 300));
    return { checked: 0, errors: 0 };
  }
  const receipts = ((await response.json()).data ?? {}) as Record<string, ExpoReceipt>;
  let errors = 0;
  for (const update of receiptUpdates(receipts)) {
    if (update.status === 'receipt_error') {
      errors++;
      console.error('Receipt Expo galat:', update.error_code, update.error_message ?? '');
    }
    await supabase
      .from('push_deliveries')
      .update({ status: update.status, error_code: update.error_code, error_message: update.error_message, checked_at: new Date().toISOString() })
      .eq('ticket_id', update.ticket_id);
  }
  return { checked: Object.keys(receipts).length, errors };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  const secret = Deno.env.get('SEND_PUSH_SECRET') ?? '';
  if (!secret || !safeEqual(req.headers.get('x-send-push-secret') ?? '', secret)) return json(401, { error: 'unauthorized' });

  let body: { notification_id?: unknown; check_receipts?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'invalid_body' });
  }

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  if (body.check_receipts === true) return json(200, await checkReceipts(supabase));

  const notificationId = Number(body.notification_id);
  if (!Number.isInteger(notificationId) || notificationId <= 0) return json(400, { error: 'invalid_body' });

  const { data: notification, error } = await supabase
    .from('notifications')
    .select('id, user_id, title, body, link, data')
    .eq('id', notificationId)
    .maybeSingle<NotificationRow>();
  if (error) return json(500, { error: 'load_failed' });
  if (!notification) return json(404, { error: 'not_found' });

  // Tujuan di aplikasi: notifikasi pesanan dari web hanya punya kode "LC-..." -> cari id pesanannya.
  const target = baseTarget(notification);
  let url = target.url;
  if (target.orderCode) {
    const { data: order } = await supabase.from('orders').select('id').eq('code', target.orderCode).maybeSingle<{ id: number }>();
    if (order) url = `/orders/${order.id}`;
  }
  // Simpan tujuan ke data agar daftar Notifikasi di aplikasi langsung tahu harus membuka apa.
  if ((notification.data ?? {}).url !== url) {
    await supabase
      .from('notifications')
      .update({ data: { ...(notification.data ?? {}), url, category: target.category } })
      .eq('id', notification.id);
  }

  const { data: tokenRows } = await supabase.from('push_tokens').select('token, prefs').eq('user_id', notification.user_id);
  const tokens = tokensFor((tokenRows ?? []) as TokenRow[], target.category);
  if (tokens.length === 0) {
    await record(supabase, [{
      notification_id: notification.id, user_id: notification.user_id, token_hint: null, status: 'no_tokens',
      error_code: (tokenRows ?? []).length ? 'CategoryDisabled' : 'NoRegisteredDevice',
      error_message: (tokenRows ?? []).length ? `Kategori ${target.category} dimatikan di semua HP penerima.` : 'Penerima belum punya HP terdaftar.',
      ticket_id: null,
    }]);
    return json(200, { sent: 0, reason: 'no_tokens' });
  }

  const messages = buildMessages(notification, tokens, target.category, url);
  let sent = 0;
  const dead: string[] = [];
  for (const batch of chunk(messages)) {
    const response = await fetch(EXPO_PUSH_URL, { method: 'POST', headers: expoHeaders(), body: JSON.stringify(batch) });
    if (!response.ok) {
      const text = (await response.text()).slice(0, 300);
      const code = (() => {
        try {
          return String(JSON.parse(text).errors?.[0]?.code ?? `HTTP_${response.status}`);
        } catch {
          return `HTTP_${response.status}`;
        }
      })();
      console.error('Expo push ditolak:', code);
      await record(supabase, batch.map((message) => ({
        notification_id: notification.id, user_id: notification.user_id, token_hint: tokenHint(message.to),
        status: 'request_error' as const, error_code: code.slice(0, 60), error_message: text.slice(0, 300), ticket_id: null,
      })));
      continue;
    }
    const tickets = ((await response.json()).data ?? []) as ExpoTicket[];
    const rows = deliveriesFromTickets(notification, batch, tickets);
    for (const row of rows) {
      if (row.status === 'ticket_error') console.error('Tiket Expo galat:', row.error_code, row.token_hint);
    }
    await record(supabase, rows);
    sent += rows.filter((row) => row.status === 'ticket_ok').length;
    dead.push(...deadTokens(batch, tickets));
  }
  if (dead.length) await supabase.from('push_tokens').delete().in('token', dead);

  // Sambil jalan: ambil receipt tiket lama yang sudah waktunya (tanpa menunda kiriman ini).
  const receipts = await checkReceipts(supabase);
  return json(200, { sent, removedTokens: dead.length, url, receiptsChecked: receipts.checked });
});
