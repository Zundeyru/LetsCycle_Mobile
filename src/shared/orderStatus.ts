import type { OrderStatus } from '@/shared/types/supabase';

/** Label status pesanan (sama maknanya dengan web). */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  unpaid: 'Belum dibayar',
  paid: 'Menunggu diproses penjual',
  packed: 'Dikemas',
  shipped: 'Dikirim',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
  return_requested: 'Pengajuan pengembalian',
  returned: 'Dikembalikan',
};

/** Tab "Pesanan Saya" ala marketplace: satu tab bisa mencakup beberapa status. */
export const BUYER_ORDER_TABS: { key: string; label: string; statuses: OrderStatus[] }[] = [
  { key: 'unpaid', label: 'Belum Bayar', statuses: ['unpaid'] },
  { key: 'process', label: 'Diproses', statuses: ['paid', 'packed'] },
  { key: 'shipped', label: 'Dikirim', statuses: ['shipped'] },
  { key: 'completed', label: 'Selesai', statuses: ['completed'] },
  { key: 'other', label: 'Batal/Retur', statuses: ['cancelled', 'return_requested', 'returned'] },
];

/** Tab "Pesanan Masuk" di Toko Saya. */
export const SELLER_ORDER_TABS: { key: string; label: string; statuses: OrderStatus[] }[] = [
  { key: 'paid', label: 'Perlu Diproses', statuses: ['paid'] },
  { key: 'packed', label: 'Dikemas', statuses: ['packed'] },
  { key: 'shipped', label: 'Dikirim', statuses: ['shipped'] },
  { key: 'completed', label: 'Selesai', statuses: ['completed'] },
  { key: 'other', label: 'Belum Bayar/Batal/Retur', statuses: ['unpaid', 'cancelled', 'return_requested', 'returned'] },
];

/** Ongkir flat per toko dari RPC checkout di database (simulasi). Hanya untuk pratinjau di keranjang. */
export const SHIPPING_FEE_PER_SHOP = 9000;
/** Pengembalian boleh diajukan maksimal 7 hari setelah pesanan selesai (aturan RPC request_return). */
export const RETURN_WINDOW_DAYS = 7;
