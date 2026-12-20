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
