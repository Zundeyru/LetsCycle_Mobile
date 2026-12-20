import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage } from '@/shared/errors';
import { logger } from '@/lib/logger';

export type QueryStatus = 'idle' | 'loading' | 'success' | 'error';

/**
 * Pola Week 9 yang dipakai berulang: async di dalam useEffect + AbortController di cleanup,
 * state diubah hanya setelah await dan bila request belum dibatalkan.
 *
 * `key` = identitas data (mis. `product-12`). Berganti -> ambil ulang. `null` -> tidak mengambil (mis. belum login).
 */
export function useQuery<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>, fallbackError: string) {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<QueryStatus>(key ? 'loading' : 'idle');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loadedKey, setLoadedKey] = useState(key);
  const loadRef = useRef(load);

  // Key berganti: kosongkan data lama saat render, bukan di efek (pola "adjust state on prop change").
  if (key !== loadedKey) {
    setLoadedKey(key);
    setData(null);
    setStatus(key ? 'loading' : 'idle');
    setError(null);
  }

  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const run = async () => {
      try {
        const result = await loadRef.current(controller.signal);
        if (controller.signal.aborted) return;
        setData(result);
        setStatus('success');
      } catch (loadError) {
        if (controller.signal.aborted) return;
        logger.warn(`Gagal memuat ${key}:`, loadError);
        setError(errorMessage(loadError, fallbackError));
        setStatus('error');
      }
    };
    void run();
    return () => controller.abort();
  }, [key, attempt, fallbackError]);

  /** Muat ulang dari awal dengan indikator loading (tombol "Coba Lagi"). */
  const retry = useCallback(() => {
    setStatus('loading');
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  /** Muat ulang diam-diam: data lama tetap tampil (setelah aksi atau saat layar kembali fokus). */
  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  return { data, status, error, retry, reload, setData };
}
