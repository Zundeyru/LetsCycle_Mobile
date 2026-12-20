// Supabase Edge Function: send-push (Week 11).
// Dipanggil trigger public.notifications_push (pg_net) dengan { notification_id } + header rahasia.
// service_role hanya dipakai DI SINI (server), tidak pernah ada di aplikasi.
//
// Deploy:  npx supabase functions deploy send-push --no-verify-jwt
// Secret:  npx supabase secrets set SEND_PUSH_SECRET=<sama dengan vault send_push_secret>
//          (opsional) EXPO_ACCESS_TOKEN=<token Expo bila "Enhanced push security" aktif>
import { createClient } from 'npm:@supabase/supabase-js@2';

import { baseTarget, buildMessages, chunk, deadTokens, tokensFor, type NotificationRow, type TokenRow } from './core.ts';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Bandingkan rahasia tanpa membocorkan panjang/isi lewat waktu respons. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  const secret = Deno.env.get('SEND_PUSH_SECRET') ?? '';
  if (!secret || !safeEqual(req.headers.get('x-send-push-secret') ?? '', secret)) return json(401, { error: 'unauthorized' });

  let notificationId: number;
  try {
    notificationId = Number((await req.json()).notification_id);
    if (!Number.isInteger(notificationId) || notificationId <= 0) throw new Error('id');
  } catch {
    return json(400, { error: 'invalid_body' });
  }

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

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
  if (tokens.length === 0) return json(200, { sent: 0, reason: 'no_tokens' });

  const messages = buildMessages(notification, tokens, target.category, url);
  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  let sent = 0;
  const dead: string[] = [];
  for (const batch of chunk(messages)) {
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(batch),
    });
    if (!response.ok) {
      console.error('Expo push gagal', response.status, await response.text());
      continue;
    }
    const tickets = ((await response.json()).data ?? []) as { status: string; details?: { error?: string } }[];
    sent += tickets.filter((ticket) => ticket.status === 'ok').length;
    dead.push(...deadTokens(batch, tickets));
  }
  if (dead.length) await supabase.from('push_tokens').delete().in('token', dead);

  return json(200, { sent, removedTokens: dead.length, url });
});
