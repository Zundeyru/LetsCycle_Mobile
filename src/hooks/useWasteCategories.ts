import { useCallback, useEffect, useState } from 'react';

import { WasteCategoryService } from '@/lib/supabase/wasteCategoryService';
import { errorMessage } from '@/shared/errors';
import type { WasteCategoryDto } from '@/shared/types/wasteCategories';

/** Kategori sampah + harga per kg dari Supabase (dikelola admin, sama dengan web). */
export function useWasteCategories() {
  const [categories, setCategories] = useState<WasteCategoryDto[]>([]);
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Async di dalam useEffect + cleanup AbortController (pola Week 9). State hanya diubah setelah await.
  useEffect(() => {
    const controller = new AbortController();
    const fetchData = async () => {
      try {
        const result = await WasteCategoryService.list(controller.signal);
        if (controller.signal.aborted) return;
        setCategories(result);
        setStatus('success');
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(errorMessage(loadError, 'Gagal memuat kategori sampah.'));
        setStatus('error');
      }
    };
    void fetchData();
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus('loading');
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  return { categories, status, error, retry };
}
