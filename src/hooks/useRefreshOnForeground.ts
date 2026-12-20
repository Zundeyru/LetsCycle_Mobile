import { useEffect, useRef } from 'react';

import { useAppState } from '@/hooks/useAppState';

/**
 * Week 12 lifecycle: panggil `refresh` saat aplikasi kembali aktif setelah berada di background
 * minimal `minAwayMs` (default 60 detik). Dipakai Setoran, Pesanan, Keranjang, Notifikasi.
 */
export function useRefreshOnForeground(refresh: () => void, minAwayMs = 60_000) {
  const appState = useAppState();
  const leftAt = useRef<number | null>(null);
  const refreshRef = useRef(refresh);

  useEffect(() => {
    refreshRef.current = refresh;
  });

  useEffect(() => {
    if (appState !== 'active') {
      leftAt.current ??= Date.now();
      return;
    }
    const since = leftAt.current;
    leftAt.current = null;
    if (since !== null && Date.now() - since >= minAwayMs) refreshRef.current();
  }, [appState, minAwayMs]);
}
