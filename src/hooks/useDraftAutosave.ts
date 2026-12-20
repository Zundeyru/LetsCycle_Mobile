import { useEffect, useRef } from 'react';

import { useAppState } from '@/hooks/useAppState';

/**
 * Simpan draf form: 600 ms setelah berhenti mengetik, LANGSUNG saat aplikasi ke background
 * (Week 12: "saat background simpan draft"), dan saat layar ditutup.
 */
export function useDraftAutosave<T>(value: T, save: (value: T) => void, delayMs = 600) {
  const appState = useAppState();
  const latest = useRef({ value, save });
  const dirty = useRef(false);

  useEffect(() => {
    latest.current = { value, save };
  });

  // Debounce setiap perubahan.
  useEffect(() => {
    dirty.current = true;
    const timer = setTimeout(() => {
      latest.current.save(latest.current.value);
      dirty.current = false;
    }, delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  // Ke background: tulis sekarang juga (OS bisa menutup paksa aplikasi setelah ini).
  useEffect(() => {
    if (appState !== 'active' && dirty.current) {
      latest.current.save(latest.current.value);
      dirty.current = false;
    }
  }, [appState]);

  // Layar ditutup.
  useEffect(
    () => () => {
      if (dirty.current) latest.current.save(latest.current.value);
    },
    [],
  );
}
