import type { CartItemDto } from '@/shared/types/marketplace';

/**
 * Alasan item keranjang tidak bisa di-checkout (aturan yang sama dicek ulang oleh RPC checkout).
 * Null bila item aman.
 */
export function cartItemProblem(item: CartItemDto, userId: string | undefined): string | null {
  if (item.status === 'taken_down' || item.status === 'draft' || !item.shop.sellerId) return 'Produk tidak tersedia';
  if (item.shop.sellerId === userId) return 'Produk tokomu sendiri';
  if (item.stock === 0 || item.status === 'out_of_stock') return 'Stok habis';
  if (item.qty > item.stock) return `Stok tersisa ${item.stock}`;
  return null;
}

/** Jumlah toko berbeda di keranjang = jumlah pesanan yang akan dibuat. */
export function shopCount(items: CartItemDto[]): number {
  return new Set(items.map((item) => item.shop.sellerId)).size;
}
