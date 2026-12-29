import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useAuth } from '@/context/AuthContext';
import { logger } from '@/lib/logger';
import { isAuthLink } from '@/lib/supabase/authService';
import { toast } from '@/lib/ui/toast';
import { errorMessage } from '@/shared/errors';

/**
 * Tautan konfirmasi di email (cadangan selain kode). Menangani dua keadaan:
 * - aplikasi TERTUTUP lalu dibuka oleh tautan -> `Linking.getInitialURL()`;
 * - aplikasi sedang TERBUKA -> event `url`.
 * Hanya tautan autentikasi Supabase yang diproses; isi tautan (token) tidak pernah ditulis ke log.
 */
export function AuthLinkHandler() {
  const { completeEmailLink, showSessionMessage, user } = useAuth();
  const signedIn = !!user;
  /** Tautan yang sudah diproses: URL awal bisa terbaca lagi saat komponen dipasang ulang. */
  const handled = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    const handle = async (url: string | null) => {
      if (!url || !isAuthLink(url) || handled.current.has(url)) return;
      handled.current.add(url);
      try {
        await completeEmailLink(url);
        // Berhasil: route guard membuka /welcome.
      } catch (linkError) {
        logger.warn('Tautan konfirmasi gagal diproses.'); // Sengaja tanpa URL/token.
        if (!active) return;
        const message = errorMessage(linkError, 'Tautan konfirmasi tidak dapat diproses. Masuk lagi untuk meminta kode baru.');
        if (signedIn) {
          toast.info(message); // Sudah masuk (tautan lama dibuka lagi): cukup beri tahu.
          return;
        }
        // Pesan tetap di kotak info halaman masuk (toast bisa hilang sebelum halaman itu tampil).
        showSessionMessage(message);
        router.replace('/(auth)/login');
      }
    };

    void Linking.getInitialURL().then(handle);
    const subscription = Linking.addEventListener('url', ({ url }) => void handle(url));
    return () => {
      active = false;
      subscription.remove();
    };
  }, [completeEmailLink, showSessionMessage, signedIn]);

  return null;
}
