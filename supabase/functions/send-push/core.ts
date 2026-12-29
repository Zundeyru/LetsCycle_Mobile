// Logika murni send-push (tanpa Deno/npm), supaya bisa diuji terpisah.
// Pemetaan tautan web -> layar mobile SAMA dengan src/shared/notificationRoutes.ts (aplikasi).

export type PushCategory = 'orders' | 'deposits' | 'news';

export interface NotificationRow {
  id: number;
  user_id: string;
  title: string;
  body: string;
  link: string | null;
  data: Record<string, unknown> | null;
}

export interface TokenRow {
  token: string;
  prefs: Record<string, unknown> | null;
}

/** Channel Android yang dibuat aplikasi (src/lib/notifications/localNotifications.ts). */
export const CHANNEL_BY_CATEGORY: Record<PushCategory, string> = {
  orders: 'pesanan',
  deposits: 'setoran',
  news: 'berita',
};

export const ORDER_CODE_PATTERN = /LC-\d{6}-\d{4}/;

const isInternal = (url: unknown): url is string =>
  typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') && !url.includes('://');

/** Kategori & tujuan dasar dari kolom data (mobile) atau link (web). */
export function baseTarget(n: Pick<NotificationRow, 'link' | 'data' | 'body'>): {
  category: PushCategory;
  url: string;
  orderCode: string | null;
} {
  const data = n.data ?? {};
  const category = (['orders', 'deposits', 'news'] as const).find((c) => c === data.category);
  if (isInternal(data.url)) return { category: category ?? 'orders', url: data.url, orderCode: null };

  const link = n.link ?? '';
  const orderCode = n.body.match(ORDER_CODE_PATTERN)?.[0] ?? null;
  if (/pesanan-masuk/i.test(link)) return { category: 'orders', url: '/shop/orders', orderCode };
  if (/Account\/pesanan/i.test(link)) return { category: 'orders', url: '/orders', orderCode };
  if (/Seller\/saldo/i.test(link)) return { category: 'orders', url: '/shop/balance', orderCode: null };
  if (/Seller\/produk/i.test(link)) return { category: 'orders', url: '/shop/products', orderCode: null };
  return { category: category ?? 'orders', url: '/notifications', orderCode: null };
}

/** Perangkat yang tidak mematikan kategori ini di Pengaturan. */
export function tokensFor(tokens: TokenRow[], category: PushCategory): string[] {
  return tokens.filter((t) => (t.prefs ?? {})[category] !== false).map((t) => t.token);
}

export interface ExpoMessage {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  channelId: string;
  priority: 'high';
  data: { url: string; notificationId: number; category: PushCategory };
}

export function buildMessages(n: NotificationRow, tokens: string[], category: PushCategory, url: string): ExpoMessage[] {
  return tokens.map((to) => ({
    to,
    title: n.title,
    body: n.body,
    sound: 'default',
    channelId: CHANNEL_BY_CATEGORY[category],
    priority: 'high',
    data: { url, notificationId: n.id, category },
  }));
}

/** Expo Push API menerima maksimal 100 pesan per request. */
export function chunk<T>(items: T[], size = 100): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
}

/** Token yang harus dihapus karena aplikasi sudah di-uninstall / token tidak berlaku. */
export function deadTokens(messages: ExpoMessage[], tickets: { status: string; details?: { error?: string } }[]): string[] {
  return tickets.flatMap((ticket, index) =>
    ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered' && messages[index] ? [messages[index].to] : [],
  );
}

// ---------------------------------------------------------------------------------------------------
// Jejak kiriman (tabel push_deliveries) — tanpa token lengkap.
// ---------------------------------------------------------------------------------------------------

export interface ExpoTicket {
  status: string;
  id?: string;
  message?: string;
  details?: { error?: string };
}

export interface DeliveryRow {
  notification_id: number | null;
  user_id: string | null;
  token_hint: string | null;
  status: 'no_tokens' | 'request_error' | 'ticket_error' | 'ticket_ok';
  error_code: string | null;
  error_message: string | null;
  ticket_id: string | null;
}

/** "ExponentPushToken[abcdefghijkl]" -> "…ghijkl": cukup untuk membedakan HP, tidak bisa dipakai mengirim push. */
export function tokenHint(token: string): string {
  const inner = token.replace(/^Expo(nent)?PushToken\[/, '').replace(/\]$/, '');
  return `…${inner.slice(-6)}`;
}

const clip = (text: string | undefined | null, max: number) => (text ? text.slice(0, max) : null);

/** Satu baris per pesan: tiket "ok" (menunggu receipt) atau galat beserta kodenya. */
export function deliveriesFromTickets(
  notification: Pick<NotificationRow, 'id' | 'user_id'>,
  messages: ExpoMessage[],
  tickets: ExpoTicket[],
): DeliveryRow[] {
  return messages.map((message, index) => {
    const ticket = tickets[index];
    const ok = ticket?.status === 'ok';
    return {
      notification_id: notification.id,
      user_id: notification.user_id,
      token_hint: tokenHint(message.to),
      status: ok ? 'ticket_ok' : 'ticket_error',
      error_code: ok ? null : clip(ticket?.details?.error ?? (ticket ? 'UnknownTicketError' : 'MissingTicket'), 60),
      error_message: ok ? null : clip(ticket?.message, 300),
      ticket_id: ok ? clip(ticket?.id, 100) : null,
    };
  });
}

export interface ExpoReceipt {
  status: string;
  message?: string;
  details?: { error?: string };
}

/** Hasil receipt -> pembaruan baris push_deliveries. Receipt yang belum ada (belum diproses Expo) dilewati. */
export function receiptUpdates(receipts: Record<string, ExpoReceipt>): {
  ticket_id: string;
  status: 'receipt_ok' | 'receipt_error';
  error_code: string | null;
  error_message: string | null;
}[] {
  return Object.entries(receipts).map(([ticketId, receipt]) => {
    const ok = receipt.status === 'ok';
    return {
      ticket_id: ticketId,
      status: ok ? 'receipt_ok' : 'receipt_error',
      error_code: ok ? null : clip(receipt.details?.error ?? 'UnknownReceiptError', 60),
      error_message: ok ? null : clip(receipt.message, 300),
    };
  });
}
