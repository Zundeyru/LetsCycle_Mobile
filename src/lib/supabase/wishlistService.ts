import type { ProductSummaryDto } from '@/shared/types/marketplace';

import { supabase } from './client';
import { translateDatabaseError } from './errors';
import { PRODUCT_SUMMARY_COLUMNS, toProductSummary, type ProductSummaryRow } from './productService';

/** Produk favorit (wishlist) milik user yang login. */
export const WishlistService = {
  async list(signal?: AbortSignal): Promise<ProductSummaryDto[]> {
    let query = supabase
      .from('wishlists')
      .select(`created_at, products(${PRODUCT_SUMMARY_COLUMNS})`)
      .order('created_at', { ascending: false });
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    return (data as unknown as { products: ProductSummaryRow | null }[])
      .map((row) => row.products)
      .filter((product): product is ProductSummaryRow => product !== null)
      .map(toProductSummary);
  },

  async has(productId: number): Promise<boolean> {
    const { data, error } = await supabase.from('wishlists').select('product_id').eq('product_id', productId).maybeSingle();
    if (error) throw translateDatabaseError(error);
    return data !== null;
  },

  async set(productId: number, wished: boolean): Promise<void> {
    const { error } = wished
      ? await supabase.from('wishlists').insert({ product_id: productId })
      : await supabase.from('wishlists').delete().eq('product_id', productId);
    // 23505: sudah ada di wishlist (mis. ditekan dua kali) -> anggap berhasil.
    if (error && error.code !== '23505') throw translateDatabaseError(error);
  },
};
