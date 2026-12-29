import type {
  ProductCategoryDto,
  ProductDetailDto,
  ProductSummaryDto,
  ReviewSummary,
  ShopSummary,
} from '@/shared/types/marketplace';
import { StorageBuckets, type ProductRow } from '@/shared/types/supabase';
import { asArray } from '@/shared/errors';

import { publicUrl } from './authService';
import { supabase } from './client';
import { translateDatabaseError } from './errors';

/** Kolom ringkas untuk kartu produk. `seller` di-embed lewat FK products_seller_id_fkey. */
export const PRODUCT_SUMMARY_COLUMNS =
  'id, name, price, stock, status, image_path, product_categories(name), seller:profiles!products_seller_id_fkey(id, shop_name, shop_city, avatar_path)';

export type ProductSummaryRow = Pick<ProductRow, 'id' | 'name' | 'price' | 'stock' | 'status' | 'image_path'> & {
  product_categories: { name: string } | null;
  seller: { id: string; shop_name: string | null; shop_city: string | null; avatar_path?: string | null } | null;
};

type ProductDetailRow = ProductSummaryRow &
  Pick<ProductRow, 'description' | 'sku' | 'weight_gram'> & { product_images: { path: string; position: number }[] };

export const productImageUrl = (path: string | null) => publicUrl(StorageBuckets.productImages, path);

export function toShop(seller: ProductSummaryRow['seller']): ShopSummary {
  return {
    sellerId: seller?.id ?? '',
    shopName: seller?.shop_name ?? 'Toko LetCycle',
    shopCity: seller?.shop_city ?? null,
    avatarUrl: publicUrl(StorageBuckets.avatars, seller?.avatar_path ?? null),
  };
}

export function toProductSummary(row: ProductSummaryRow): ProductSummaryDto {
  return {
    id: row.id,
    name: row.name,
    price: row.price,
    stock: row.stock,
    status: row.status,
    imageUrl: productImageUrl(row.image_path),
    categoryName: row.product_categories?.name ?? '-',
    shop: toShop(row.seller),
  };
}

/** `%` dan `_` adalah wildcard ILIKE; di-escape agar pencarian "50%" tetap harfiah. */
function likePattern(search: string) {
  return `%${search.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export interface ProductPageQuery {
  page: number;
  pageSize: number;
  search?: string;
  categoryId?: number | null;
  signal?: AbortSignal;
}

export const ProductService = {
  async categories(signal?: AbortSignal): Promise<ProductCategoryDto[]> {
    let query = supabase.from('product_categories').select('id, name, slug').order('name');
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    return asArray<ProductCategoryDto>(data, 'productService');
  },

  /**
   * Satu halaman produk: yang tersedia dulu, lalu yang stok habis (berlabel "Stok habis"), masing-masing terbaru dulu.
   * Mengambil pageSize + 1 baris untuk tahu masih ada halaman berikutnya.
   */
  async list({ page, pageSize, search, categoryId, signal }: ProductPageQuery) {
    const from = page * pageSize;
    let query = supabase
      .from('products')
      .select(PRODUCT_SUMMARY_COLUMNS)
      .in('status', ['active', 'out_of_stock'])
      .order('status', { ascending: true }) // 'active' < 'out_of_stock'
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + pageSize);
    if (search?.trim()) query = query.ilike('name', likePattern(search.trim()));
    if (categoryId) query = query.eq('category_id', categoryId);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    const rows = asArray<ProductSummaryRow>(data, 'productService');
    return { items: rows.slice(0, pageSize).map(toProductSummary), hasMore: rows.length > pageSize };
  },

  /** Null bila produk tidak ada atau tidak boleh dilihat (mis. diturunkan admin). */
  async get(id: number, signal?: AbortSignal): Promise<ProductDetailDto | null> {
    let query = supabase
      .from('products')
      .select(`${PRODUCT_SUMMARY_COLUMNS}, description, sku, weight_gram, product_images(path, position)`)
      .eq('id', id);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query.maybeSingle();
    if (error) throw translateDatabaseError(error);
    if (!data) return null;
    const row = data as unknown as ProductDetailRow;
    const extraPaths = [...row.product_images].sort((a, b) => a.position - b.position).map((image) => image.path);
    const paths = [...new Set([row.image_path, ...extraPaths].filter((path): path is string => !!path))].slice(0, 5);
    return {
      ...toProductSummary(row),
      description: row.description,
      sku: row.sku,
      weightGram: row.weight_gram,
      imageUrls: paths.map((path) => productImageUrl(path)).filter((url): url is string => !!url),
    };
  },

  async reviews(productId: number, signal?: AbortSignal): Promise<ReviewSummary> {
    let ratingsQuery = supabase.from('reviews').select('rating').eq('product_id', productId);
    let latestQuery = supabase
      .from('reviews')
      .select('id, rating, comment, created_at, buyer:profiles!reviews_buyer_id_fkey(full_name, avatar_path)')
      .eq('product_id', productId)
      .order('created_at', { ascending: false })
      .limit(10);
    if (signal) {
      ratingsQuery = ratingsQuery.abortSignal(signal);
      latestQuery = latestQuery.abortSignal(signal);
    }
    const [ratings, latest] = await Promise.all([ratingsQuery, latestQuery]);
    if (ratings.error) throw translateDatabaseError(ratings.error);
    if (latest.error) throw translateDatabaseError(latest.error);
    const values = asArray<{ rating: number }>(ratings.data, 'productService').map((item) => item.rating);
    type LatestRow = { id: number; rating: number; comment: string; created_at: string; buyer: { full_name: string; avatar_path: string | null } | null };
    return {
      count: values.length,
      average: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null,
      reviews: asArray<LatestRow>(latest.data, 'productService').map((item) => ({
        id: item.id,
        rating: item.rating,
        comment: item.comment,
        createdAt: item.created_at,
        buyerName: item.buyer?.full_name ?? 'Pembeli',
        buyerAvatarUrl: publicUrl(StorageBuckets.avatars, item.buyer?.avatar_path ?? null),
      })),
    };
  },
};
