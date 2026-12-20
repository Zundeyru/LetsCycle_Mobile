/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT DEFAULT FUNCTION
 *     2.1 STATE
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CtaBanner } from '@/components/home/CtaBanner';
import { FeatureList } from '@/components/home/FeatureList';
import { HomeFooter } from '@/components/home/HomeFooter';
import { HomeHeader } from '@/components/home/HomeHeader';
import { Hero } from '@/components/home/Hero';
import { ImpactStats } from '@/components/home/ImpactStats';
import { NewsSection } from '@/components/home/NewsSection';
import { WasteCategoryGrid } from '@/components/home/WasteCategoryGrid';
import { WhyItMatters } from '@/components/home/WhyItMatters';
import { GeofenceBanner } from '@/components/location/GeofenceBanner';
import { LocationCard } from '@/components/location/LocationCard';
import { Colors, Spacing } from '@/constants/theme';
import { useGeofence } from '@/hooks/useGeofence';
import { useNearestTps } from '@/hooks/useNearestTps';
import { useResponsive } from '@/hooks/useResponsive';
import { useShake } from '@/hooks/useShake';
import { useTpsLocations } from '@/hooks/useTpsLocations';
import { useUserLocation } from '@/hooks/useUserLocation';
import { openDepositForm } from '@/lib/navigation/depositForm';

// 1.2 EXPORT DEFAULT FUNCTION
export default function HomeScreen() {
  // 2.1 STATE
  // Beranda: akurasi seimbang (hemat baterai); berhenti otomatis saat pindah tab / app ke background.
  const userLocation = useUserLocation('balanced');
  const tps = useTpsLocations();
  const { nearest } = useNearestTps(userLocation.coordinate, tps.points);
  const geofence = useGeofence(userLocation.coordinate, tps.points);
  const activeTps = geofence.activeTps;
  // Goyangkan ponsel untuk langsung membuka kamera (potret sampah).
  useShake(() => router.push('/camera'));
  const { isDesktop, isTablet, contentMaxWidth, bottomInset } = useResponsive();

  // 2.4 MAIN RENDER
  return (
    <SafeAreaView edges={['left', 'right']} style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottomInset }}>
        {/* Header selebar layar. Desktop: logo & akun sudah ada di sidebar, jadi header tidak ditampilkan dobel. */}
        {!isDesktop && <HomeHeader />}
        <View style={[styles.content, { maxWidth: contentMaxWidth }]}>
          <Hero />
          <View style={[styles.sections, isTablet && styles.sectionsWide]}>
            {activeTps && (
              <GeofenceBanner
                tps={activeTps}
                onDeposit={() => openDepositForm(activeTps.id)}
                onDismiss={geofence.dismiss}
              />
            )}
            <LocationCard {...userLocation} nearest={nearest} />
            <WhyItMatters />
            <ImpactStats />
            {/* Tablet/desktop: dua section berdampingan agar layar lebar tidak kosong di sisi kanan. */}
            <View style={[styles.group, isTablet && styles.row]}>
              <View style={styles.cell}>
                <FeatureList />
              </View>
              <View style={styles.cell}>
                <CtaBanner />
              </View>
            </View>
            <WasteCategoryGrid />
            <NewsSection />
          </View>
          <HomeFooter />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  content: { width: '100%', alignSelf: 'center' },
  sections: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.section, gap: Spacing.section },
  sectionsWide: { paddingHorizontal: Spacing.xxl },
  group: { gap: Spacing.section },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: Spacing.xl },
  cell: { flex: 1 },
});
