import type { NotificationRow } from '@/shared/types/supabase';

/**
 * Tujuan layar untuk sebuah notifikasi. SAMA dengan supabase/functions/send-push/core.ts (Edge Function):
 * notifikasi baru membawa data.url; notifikasi lama dari web hanya punya link web + kode pesanan "LC-...".
 */
export type NotificationCategory = 'orders' | 'deposits' | 'news';

export const ORDER_CODE_PATTERN = /LC-\d{6}-\d{4}/;

const isInternal = (url: unknown): url is string =>
  typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') && !url.includes('://');

export function notificationTarget(n: Pick<NotificationRow, 'link' | 'data' | 'body'>): {
  category: NotificationCategory;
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

/** URL dari payload push (data.url). Hanya path internal yang diterima. */
export function urlFromPushData(data: unknown): string | null {
  const url = (data as { url?: unknown } | null)?.url;
  return isInternal(url) ? url : null;
}
