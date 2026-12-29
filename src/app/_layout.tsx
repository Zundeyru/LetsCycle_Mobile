import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFonts } from 'expo-font';
import { router, Stack, useGlobalSearchParams, useSegments, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display/700Bold';
import { Poppins_400Regular } from '@expo-google-fonts/poppins/400Regular';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins/600SemiBold';
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { AuthLinkHandler } from '@/components/auth/AuthLinkHandler';
import { Button } from '@/components/common/Button';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { ToastHost } from '@/components/common/ToastHost';
import { NotificationsBridge } from '@/components/notifications/NotificationsBridge';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import { logger } from '@/lib/logger';
import { safeReturnTo } from '@/lib/navigation/returnTo';
import { useAppStore } from '@/store/appStore';

void SplashScreen.preventAutoHideAsync();

/**
 * Error boundary GLOBAL (Week 14, Expo Router): galat render di layar mana pun berakhir di sini, bukan
 * layar putih/merah. Pengguna hanya melihat pesan ramah; detail teknis ke logger (disamarkan di production).
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    logger.error('Galat tak tertangani di layar:', error);
  }, [error]);
  return (
    <View style={styles.loading}>
      <Text style={styles.errorTitle}>Terjadi kendala</Text>
      <Text style={styles.errorText}>Terjadi kendala. Silakan coba lagi.</Text>
      <Button onPress={() => void retry()}>Muat ulang</Button>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_700Bold,
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync();
  }, [fontError, fontsLoaded]);

  if (fontError) throw fontError;
  if (!fontsLoaded) return null;

  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </AuthProvider>
  );
}

/** Layar yang hanya boleh dibuka setelah masuk. Tamu diarahkan ke login lalu kembali ke sini. */
const PROTECTED_TAB_ROUTES: Record<string, string> = { account: '/account' };
const PROTECTED_STACK_ROUTES = new Set(['cart', 'checkout', 'orders', 'addresses', 'wishlist', 'shop', 'profile', 'notifications', 'admin', 'courier']);

/** Path saat ini dari segmen router, mis. ['orders', '[id]'] + { id: '12' } -> '/orders/12'. */
function currentPath(segments: string[], params: Record<string, string | string[] | undefined>): string {
  const parts = segments
    .filter((segment) => segment !== 'index')
    .map((segment) => (segment.startsWith('[') ? String(params[segment.slice(1, -1)] ?? '') : segment));
  return `/${parts.join('/')}`;
}

function RootNavigator() {
  const { isReady, user, initializationError, retryInitialization } = useAuth();
  const segments = useSegments();
  const params = useGlobalSearchParams<{ returnTo?: string }>();
  const { returnTo } = params;
  const hydrated = useAppStore((state) => state.hydrated);
  /** Akun yang baru terkonfirmasi dan belum melihat layar Selamat datang (Fase 1). */
  const welcomePendingFor = useAppStore((state) => state.welcomePendingFor);
  /** Belum login dan belum memilih "tamu": tampilkan layar awal Masuk / Daftar / Tamu. */
  const guestMode = useAppStore((state) => state.guestMode);

  // Route guard: tamu / user (admin memakai guard yang sama + cek role di layarnya).
  useEffect(() => {
    if (!isReady || !hydrated) return;

    // Baru saja terkonfirmasi (kode/tautan): tampilkan Selamat datang sekali, sebelum layar asal/Beranda.
    if (user && welcomePendingFor === user.id) {
      if (segments[0] !== 'welcome') router.replace('/welcome');
      return;
    }

    const protectedPath =
      segments[0] === '(tabs)'
        ? PROTECTED_TAB_ROUTES[segments.slice(1)[0] ?? '']
        : PROTECTED_STACK_ROUTES.has(segments[0] ?? '')
          ? currentPath(segments, params)
          : undefined;
    // Belum login & belum memilih: layar awal dulu. Tujuan (mis. tautan produk) diingat lewat returnTo.
    if (!user && !guestMode && segments[0] !== '(auth)') {
      const path = currentPath(segments, params);
      const target = path === '/' || path === '/(tabs)' ? null : path;
      router.replace({ pathname: '/(auth)/start', params: target ? { returnTo: target } : {} });
      return;
    }

    if (segments[0] === '(auth)' && user) {
      // Baru saja masuk/daftar: kembali ke layar asal bila ada.
      router.replace(safeReturnTo(returnTo) ?? '/(tabs)');
    } else if (protectedPath && !user) {
      router.replace({ pathname: '/(auth)/login', params: { returnTo: protectedPath } });
    }
  }, [guestMode, hydrated, isReady, params, returnTo, segments, user, welcomePendingFor]);

  // Week 12 hydration: tunggu sesi (SecureStore) DAN preferensi/draf (AsyncStorage) selesai dibaca.
  if (!isReady || !hydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={Colors.primary} size="large" />
        <Text style={styles.loadingText}>{isReady ? 'Memulihkan preferensi & draf...' : 'Menyiapkan LetCycle...'}</Text>
      </View>
    );
  }

  if (initializationError) {
    return (
      <View style={styles.loading}>
        <Text style={styles.errorTitle}>Data akun belum dapat dibuka</Text>
        <Text style={styles.errorText}>{initializationError}</Text>
        <Button onPress={() => void retryInitialization()}>Coba lagi</Button>
      </View>
    );
  }

  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(auth)" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="product/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="cart" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="checkout" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="orders/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="orders/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="orders/pay/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="orders/[id]/tracking" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="courier/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="courier/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="addresses" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="wishlist" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="shop/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="shop/products/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="shop/products/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="shop/orders" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="shop/balance" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="shop/settings" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="profile/edit" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="news/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="news/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="guide" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="admin/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="admin/news/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="admin/news/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="admin/tps/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="admin/tps/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="admin/users" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="admin/couriers" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="admin/withdrawals" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="admin/notifications" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="admin/revenue" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="admin/fees" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen
          name="camera"
          options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: '#000' } }}
        />
      </Stack>
      {/* Week 11: izin push, registrasi token, buka layar dari notifikasi, badge belum dibaca. */}
      <NotificationsBridge />
      {/* Fase 1: tautan konfirmasi email (cadangan kode OTP) saat aplikasi tertutup maupun terbuka. */}
      <AuthLinkHandler />
      {/* Week 14: banner offline global + toast singkat (sukses / info / galat ringan). */}
      <OfflineBanner />
      <ToastHost />
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    backgroundColor: Colors.background,
  },
  loadingText: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.small },
  errorTitle: { color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.display, textAlign: 'center' },
  errorText: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 21, textAlign: 'center' },
});
