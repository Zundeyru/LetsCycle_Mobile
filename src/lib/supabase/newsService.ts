import type { ImpactStats, NewsDetailDto, NewsSummaryDto } from '@/shared/types/news';
import { StorageBuckets, type NewsRow } from '@/shared/types/supabase';

import { publicUrl } from './authService';
import { supabase } from './client';
import { translateDatabaseError } from './errors';

export const NEWS_SUMMARY_COLUMNS = 'id, title, excerpt, cover_path, status, published_at, created_at';

type SummaryRow = Pick<NewsRow, 'id' | 'title' | 'excerpt' | 'cover_path' | 'status' | 'published_at' | 'created_at'>;

export function toNewsSummary(row: SummaryRow): NewsSummaryDto {
  return {
    id: row.id,
    title: row.title,
    excerpt: row.excerpt,
    coverUrl: publicUrl(StorageBuckets.newsImages, row.cover_path),
    status: row.status,
    publishedAt: row.published_at,
    createdAt: row.created_at,
  };
}

export function toNewsDetail(row: NewsRow): NewsDetailDto {
  return { ...toNewsSummary(row), slug: row.slug, content: row.content, coverPath: row.cover_path };
}

/** Berita lingkungan (dikelola admin, dibaca publik bila status published). */
export const NewsService = {
  async listPublished(page: number, pageSize: number, signal?: AbortSignal) {
    const from = page * pageSize;
    let query = supabase
      .from('news')
      .select(NEWS_SUMMARY_COLUMNS)
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + pageSize);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    const rows = data as SummaryRow[];
    return { items: rows.slice(0, pageSize).map(toNewsSummary), hasMore: rows.length > pageSize };
  },

  async get(id: number, signal?: AbortSignal): Promise<NewsDetailDto | null> {
    let query = supabase.from('news').select('*').eq('id', id);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query.maybeSingle<NewsRow>();
    if (error) throw translateDatabaseError(error);
    return data ? toNewsDetail(data) : null;
  },

  /**
   * Statistik dampak Beranda dari data nyata (RPC agregat home_impact_stats).
   * Bila migrasi belum dijalankan, angka yang bisa dibaca publik (produk & TPS aktif) tetap tampil.
   */
  async impactStats(signal?: AbortSignal): Promise<ImpactStats | Partial<ImpactStats>> {
    let rpc = supabase.rpc('home_impact_stats');
    if (signal) rpc = rpc.abortSignal(signal);
    const { data, error } = await rpc.single<{
      completed_kg: number | string;
      completed_value: number | string;
      completed_count: number;
      active_products: number;
      active_shops: number;
      active_tps: number;
    }>();
    if (!error && data) {
      return {
        completedKg: Number(data.completed_kg),
        completedValue: Number(data.completed_value),
        completedCount: data.completed_count,
        activeProducts: data.active_products,
        activeShops: data.active_shops,
        activeTps: data.active_tps,
      };
    }
    if (error && error.code !== 'PGRST202') throw translateDatabaseError(error);
    const [products, tps] = await Promise.all([
      supabase.from('products').select('id', { count: 'exact', head: true }).eq('status', 'active'),
      supabase.from('tps_locations').select('id', { count: 'exact', head: true }).eq('is_active', true),
    ]);
    if (products.error) throw translateDatabaseError(products.error);
    if (tps.error) throw translateDatabaseError(tps.error);
    return { activeProducts: products.count ?? 0, activeTps: tps.count ?? 0 };
  },
};
