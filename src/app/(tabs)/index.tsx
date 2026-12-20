/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT DEFAULT FUNCTION
 *     2.1 STATE
 *     2.2 FUNCTION
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import { router, useIsFocused, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { ContributionCard } from '@/components/home/ContributionCard';
import { HomeHeader } from '@/components/home/HomeHeader';
import { LastDepositCard } from '@/components/home/LastDepositCard';
import { NearbyTpsCard } from '@/components/home/NearbyTpsCard';
import { NewsPreviewCard } from '@/components/home/NewsPreviewCard';
import { QuickActions, type QuickAction } from '@/components/home/QuickActions';
import { WastePriceCard } from '@/components/home/WastePriceCard';
import { GeofenceBanner } from '@/components/location/GeofenceBanner';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useGeofence } from '@/hooks/useGeofence';
import { useHomeDashboard } from '@/hooks/useHomeDashboard';
import { useResponsive } from '@/hooks/useResponsive';
import { useShake } from '@/hooks/useShake';
import { useUserLocation } from '@/hooks/useUserLocation';
import { openDepositForm, openNewDepositForm } from '@/lib/navigation/depositForm';
import { requireLogin } from '@/lib/navigation/returnTo';

/** Lebar maksimum isi Beranda (tablet: tetap satu kolom di tengah). */
const MAX_WIDTH = 520;

// 1.2 EXPORT DEFAULT FUNCTION
/** Beranda = dasbor personal: kontribusi, menu cepat, setoran terakhir, TPS terdekat, harga, berita. */
export default function HomeScreen() {
  // 2.1 STATE
  const { user } = useAuth();
  const isGuest = !user;
  const isFocused = useIsFocused();
  const { bottomInset } = useResponsive();
  // Akurasi seimbang (hemat baterai). Hanya MENGECEK izin, tidak memunculkan dialog saat Beranda dibuka.
  const location = useUserLocation('balanced');
  // Diurai per bagian (bukan satu objek utuh): callback hanya bergantung pada `retry` yang stabil,
  // jadi React Compiler tidak merender ulang kartu yang datanya tetap saat posisi GPS berubah (Week 13).
  const {
    summary,
    lastDeposit,
    nearbyTps,
    allTps,
    prices,
    latestNews,
    activeOrders,
    unreadCount,
    refreshing,
    refresh,
    retry,
  } = useHomeDashboard(location.coordinate);
  const geofence = useGeofence(location.coordinate, allTps);
  const activeTps = geofence.activeTps;
  // Week 7: goyangkan ponsel untuk langsung membuka kamera (foto sampah untuk setoran).
  useShake(() => router.push('/camera'));

  // 2.2 FUNCTION
  /** Menu yang butuh akun: tamu diarahkan ke login lalu kembali ke tujuan. */
  const openPrivate = (path: string) => (user ? router.push(path as Href) : requireLogin(path));

  const enableLocation = () => {
    if (location.status === 'denied' && !location.canAskAgain) void Linking.openSettings();
    else void location.refresh();
  };

  const actions: QuickAction[] = [
    { label: 'Pesanan Saya', icon: 'package-variant-closed', badge: activeOrders, onPress: () => openPrivate('/orders') },
    // /shop menampilkan form "Buka Toko" bila toko belum dibuka.
    { label: 'Toko Saya', icon: 'storefront-outline', onPress: () => openPrivate('/shop') },
    { label: 'Wishlist', icon: 'heart-outline', onPress: () => openPrivate('/wishlist') },
    { label: 'Panduan Pilah', icon: 'book-open-variant', onPress: () => router.push('/guide') },
  ];

  const neverDeposited = lastDeposit.status === 'success' && lastDeposit.data === null;

  // 2.4 MAIN RENDER
  return (
    <View style={styles.screen}>
      {/* Status bar terang di atas header gelap, hanya selama Beranda aktif. */}
      {isFocused && <StatusBar style="light" />}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomInset }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            colors={[Colors.primary]}
            tintColor={Colors.surface}
            progressBackgroundColor={Colors.surface}
          />
        }>
        <HomeHeader
          name={user?.name ?? null}
          unreadCount={unreadCount}
          maxWidth={MAX_WIDTH}
          onPressAvatar={() => router.navigate('/(tabs)/account')}
          onPressNotifications={() => router.push('/notifications')}
        />
        <View style={styles.content}>
          <ContributionCard
            isGuest={isGuest}
            summary={summary}
            neverDeposited={neverDeposited}
            onRecord={openNewDepositForm}
            onLogin={() => router.push('/(auth)/login')}
            onRetry={() => retry('summary')}
          />

          {activeTps && (
            <GeofenceBanner tps={activeTps} onDeposit={() => openDepositForm(activeTps.id)} onDismiss={geofence.dismiss} />
          )}

          <QuickActions actions={actions} />

          {!isGuest && (
            <LastDepositCard
              deposit={lastDeposit}
              onOpenHistory={() => router.navigate('/(tabs)/deposits')}
              onRetry={() => retry('lastDeposit')}
            />
          )}

          <NearbyTpsCard
            tps={nearbyTps}
            needsLocation={location.status === 'prompt' || location.status === 'denied'}
            onEnableLocation={enableLocation}
            onOpenMap={() => router.navigate('/(tabs)/location')}
            onOpenTps={(id) => router.navigate({ pathname: '/(tabs)/location', params: { tpsId: String(id), t: String(Date.now()) } })}
            onRetry={() => retry('tps')}
          />

          <WastePriceCard
            prices={prices}
            onSeeAll={() => router.push('/guide')}
            onRetry={() => retry('prices')}
          />

          <NewsPreviewCard
            news={latestNews}
            onSeeAll={() => router.push('/news')}
            onOpen={(id) => router.push({ pathname: '/news/[id]', params: { id: String(id) } })}
            onRetry={() => retry('latestNews')}
          />
        </View>
      </ScrollView>
    </View>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: Spacing.lg, gap: 18 },
});
