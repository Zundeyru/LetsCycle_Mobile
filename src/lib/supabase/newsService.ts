import type { NewsDetailDto, NewsSummaryDto } from '@/shared/types/news';
import { StorageBuckets, type NewsRow } from '@/shared/types/supabase';
import { asArray } from '@/shared/errors';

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
    const rows = asArray<SummaryRow>(data, 'newsService');
    return { items: rows.slice(0, pageSize).map(toNewsSummary), hasMore: rows.length > pageSize };
  },

  async get(id: number, signal?: AbortSignal): Promise<NewsDetailDto | null> {
    let query = supabase.from('news').select('*').eq('id', id);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query.maybeSingle<NewsRow>();
    if (error) throw translateDatabaseError(error);
    return data ? toNewsDetail(data) : null;
  },
};
