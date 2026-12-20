import { useCallback, useEffect, useState } from 'react';

import { TpsService } from '@/lib/supabase/tpsService';
import { errorMessage } from '@/shared/errors';
import type { TpsDto } from '@/shared/types/tps';

/** Daftar TPS dari Supabase (pola Week 9: async di useEffect + AbortController + retry). */
export function useTpsLocations() {
  const [points, setPoints] = useState<TpsDto[]>([]);
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const fetchData = async () => {
      try {
        const result = await TpsService.list(controller.signal);
        if (controller.signal.aborted) return;
        setPoints(result);
        setStatus('success');
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(errorMessage(loadError, 'Gagal memuat lokasi TPS.'));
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

  return { points, status, error, retry };
}
