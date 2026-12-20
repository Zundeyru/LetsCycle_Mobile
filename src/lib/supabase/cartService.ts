import type { CartItemDto } from '@/shared/types/marketplace';
import { MarketplaceLimits, MarketplaceValidator } from '@/shared/validators/marketplaceValidator';
import { asArray } from '@/shared/errors';

import { supabase } from './client';
import { translateDatabaseError } from './errors';
import { PRODUCT_SUMMARY_COLUMNS, toProductSummary, type ProductSummaryRow } from './productService';

type CartRow = { product_id: number; qty: number; products: ProductSummaryRow | null };

function toCartItem(row: CartRow): CartItemDto {
  // Produk bisa tak terlihat lagi (dihapus/diturunkan admin): RLS mengembalikan null.
  if (!row.products) {
    return {
      productId: row.product_id,
      qty: row.qty,
      name: 'Produk tidak tersedia',
      price: 0,
      stock: 0,
      status: 'taken_down',
      imageUrl: null,
      shop: { sellerId: '', shopName: 'Tidak tersedia', shopCity: null, avatarUrl: null },
    };
  }
  const product = toProductSummary(row.products);
  return {
    productId: product.id,
    qty: row.qty,
    name: product.name,
    price: product.price,
    stock: product.stock,
    status: product.status,
    imageUrl: product.imageUrl,
    shop: product.shop,
  };
}

/** Keranjang milik user yang login (RLS: hanya pemilik). */
export const CartService = {
  async list(signal?: AbortSignal): Promise<CartItemDto[]> {
    let query = supabase
      .from('cart_items')
      .select(`product_id, qty, products(${PRODUCT_SUMMARY_COLUMNS})`)
      .order('created_at', { ascending: true });
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    return asArray<CartRow>(data, 'cartService').map(toCartItem);
  },

  async count(): Promise<number> {
    const { count, error } = await supabase.from('cart_items').select('product_id', { count: 'exact', head: true });
    if (error) throw translateDatabaseError(error);
    return count ?? 0;
  },

  /** Tambah ke keranjang; bila produk sudah ada, jumlahnya ditambahkan (maks. 99). */
  async add(productId: number, qty = 1): Promise<void> {
    MarketplaceValidator.qty(qty);
    const { data: existing, error: readError } = await supabase
      .from('cart_items')
      .select('qty')
      .eq('product_id', productId)
      .maybeSingle<{ qty: number }>();
    if (readError) throw translateDatabaseError(readError);

    const { error } = existing
      ? await supabase
          .from('cart_items')
          .update({ qty: Math.min(MarketplaceLimits.qtyMax, existing.qty + qty) })
          .eq('product_id', productId)
      : await supabase.from('cart_items').insert({ product_id: productId, qty });
    if (error) throw translateDatabaseError(error);
  },

  async setQty(productId: number, qty: number): Promise<void> {
    const { error } = await supabase
      .from('cart_items')
      .update({ qty: MarketplaceValidator.qty(qty) })
      .eq('product_id', productId);
    if (error) throw translateDatabaseError(error);
  },

  async remove(productId: number): Promise<void> {
    const { error } = await supabase.from('cart_items').delete().eq('product_id', productId);
    if (error) throw translateDatabaseError(error);
  },
};
