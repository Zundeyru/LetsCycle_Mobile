import NetInfo from '@react-native-community/netinfo';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ProductService } from '@/lib/supabase/productService';
import { errorMessage } from '@/shared/errors';
import type { ProductSummaryDto } from '@/shared/types/marketplace';
import { logger } from '@/lib/logger';

const PAGE_SIZE = 20;

export type ProductListStatus = 'loading' | 'success' | 'empty' | 'error' | 'offline';

async function isOffline(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    return state.isConnected === false;
  } catch {
    return false;
  }
}

/**
 * Katalog produk aktif dari Supabase dengan pagination (20 per halaman, infinite scroll),
 * pencarian nama, filter kategori, dan pull-to-refresh.
 */
export function useProducts(search: string, categoryId: number | null) {
  const [items, setItems] = useState<ProductSummaryDto[]>([]);
  const [status, setStatus] = useState<ProductListStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  /** Menandai query aktif; hasil "muat lebih" dari query lama (filter sudah berganti) diabaikan. */
  const queryId = useRef(0);

  // Halaman pertama: setiap kali pencarian/kategori berubah atau user menarik untuk refresh.
  useEffect(() => {
    const controller = new AbortController();
    const currentQuery = ++queryId.current;
    const run = async () => {
      try {
        const result = await ProductService.list({ page: 0, pageSize: PAGE_SIZE, search, categoryId, signal: controller.signal });
        if (controller.signal.aborted) return;
        setItems(result.items);
        setHasMore(result.hasMore);
        setPage(0);
        setStatus(result.items.length ? 'success' : 'empty');
      } catch (loadError) {
        if (controller.signal.aborted) return;
        const offline = await isOffline();
        if (controller.signal.aborted || currentQuery !== queryId.current) return;
        setError(offline ? 'Tidak ada koneksi internet. Periksa koneksi lalu coba lagi.' : errorMessage(loadError, 'Gagal memuat produk.'));
        setStatus(offline ? 'offline' : 'error');
      } finally {
        if (!controller.signal.aborted) setRefreshing(false);
      }
    };
    void run();
    return () => controller.abort();
  }, [search, categoryId, attempt]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || status !== 'success') return;
    const currentQuery = queryId.current;
    setLoadingMore(true);
    try {
      const result = await ProductService.list({ page: page + 1, pageSize: PAGE_SIZE, search, categoryId });
      if (currentQuery !== queryId.current) return;
      setItems((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...result.items.filter((item) => !seen.has(item.id))];
      });
      setHasMore(result.hasMore);
      setPage((value) => value + 1);
    } catch (loadError) {
      logger.warn('Gagal memuat halaman berikutnya:', loadError);
    } finally {
      setLoadingMore(false);
    }
  }, [categoryId, hasMore, loadingMore, page, search, status]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    setAttempt((value) => value + 1);
  }, []);

  const retry = useCallback(() => {
    setStatus('loading');
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  return { items, status, error, hasMore, loadingMore, refreshing, loadMore, refresh, retry };
}
