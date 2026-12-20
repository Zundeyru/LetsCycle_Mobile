import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

/**
 * Muat ulang saat layar KEMBALI difokuskan (mis. kembali dari detail). Fokus pertama dilewati karena
 * data sudah dimuat oleh efek awal: tanpa ini setiap layar memuat data dua kali saat dibuka (Week 13).
 */
export function useReloadOnRefocus(reload: () => void) {
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      reload();
    }, [reload]),
  );
}
