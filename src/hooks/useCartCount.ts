import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { useAuth } from '@/context/AuthContext';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { CartService } from '@/lib/supabase/cartService';
import { useAppStore } from '@/store/appStore';
import { logger } from '@/lib/logger';

/** Ambil ulang jumlah keranjang dari server lalu simpan di store global (badge di semua layar ikut berubah). */
export async function refreshCartCount() {
  try {
    useAppStore.getState().setCartCount(await CartService.count());
  } catch (error) {
    logger.warn('Jumlah keranjang tidak terbaca:', error);
  }
}

/** Badge keranjang dari store global; dihitung ulang saat layar fokus & saat app kembali aktif > 60 dtk. */
export function useCartCount() {
  const { user } = useAuth();
  const count = useAppStore((state) => state.cartCount);
  const userId = user?.id ?? null;

  useFocusEffect(
    useCallback(() => {
      if (userId) void refreshCartCount();
    }, [userId]),
  );
  useRefreshOnForeground(() => {
    if (userId) void refreshCartCount();
  });

  return userId ? count : 0;
}
