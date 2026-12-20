import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage } from '@/shared/errors';
import { logger } from '@/lib/logger';

export interface Page<T> {
  items: T[];
  hasMore: boolean;
}

export type PagedStatus = 'idle' | 'loading' | 'success' | 'error';

/**
 * Daftar ber-halaman (Week 13): halaman pertama dimuat di useEffect + AbortController (pola Week 9),
 * halaman berikutnya lewat `loadMore` (dipanggil FlatList onEndReached; servis memakai range() Supabase).
 * `key` berganti (mis. tab status) -> mulai lagi dari halaman 0. `null` -> tidak memuat.
 */
export function usePagedQuery<T extends { id: number | string }>(
  key: string | null,
  fetchPage: (page: number, signal?: AbortSignal) => Promise<Page<T>>,
  fallbackError: string,
) {
  const [items, setItems] = useState<T[]>([]);
  const [status, setStatus] = useState<PagedStatus>(key ? 'loading' : 'idle');
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loadedKey, setLoadedKey] = useState(key);
  const fetchRef = useRef(fetchPage);
  /** Naik setiap muat ulang halaman 0; hasil "muat lebih" dari generasi lama diabaikan. */
  const generation = useRef(0);

  if (key !== loadedKey) {
    setLoadedKey(key);
    setItems([]);
    setStatus(key ? 'loading' : 'idle');
    setError(null);
    setHasMore(false);
  }

  useEffect(() => {
    fetchRef.current = fetchPage;
  });

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    generation.current += 1;
    const run = async () => {
      try {
        const result = await fetchRef.current(0, controller.signal);
        if (controller.signal.aborted) return;
        setItems(result.items);
        setHasMore(result.hasMore);
        setPage(0);
        setStatus('success');
      } catch (loadError) {
        if (controller.signal.aborted) return;
        logger.warn(`Gagal memuat ${key}:`, loadError);
        setError(errorMessage(loadError, fallbackError));
        // Muat ulang diam-diam yang gagal tidak menghapus data yang sudah tampil.
        setStatus((previous) => (previous === 'success' ? previous : 'error'));
      } finally {
        if (!controller.signal.aborted) setRefreshing(false);
      }
    };
    void run();
    return () => controller.abort();
  }, [key, attempt, fallbackError]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || status !== 'success') return;
    const current = generation.current;
    setLoadingMore(true);
    try {
      const result = await fetchRef.current(page + 1);
      if (current !== generation.current) return;
      setItems((previous) => {
        const seen = new Set(previous.map((item) => item.id));
        return [...previous, ...result.items.filter((item) => !seen.has(item.id))];
      });
      setHasMore(result.hasMore);
      setPage((value) => value + 1);
    } catch (moreError) {
      logger.warn('Halaman berikutnya gagal dimuat:', moreError);
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, page, status]);

  /** Tarik untuk refresh (indikator RefreshControl). */
  const refresh = useCallback(() => {
    setRefreshing(true);
    setAttempt((value) => value + 1);
  }, []);
  /** Muat ulang diam-diam (layar kembali fokus / app kembali aktif). */
  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  /** Tombol "Coba Lagi" setelah gagal. */
  const retry = useCallback(() => {
    setStatus('loading');
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  return { items, setItems, status, error, hasMore, loadingMore, refreshing, loadMore, refresh, reload, retry };
}
