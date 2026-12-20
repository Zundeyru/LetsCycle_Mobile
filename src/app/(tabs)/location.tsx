/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT DEFAULT FUNCTION
 *     2.1 STATE
 *     2.2 FUNCTION
 *     2.3 CONDITIONAL RENDERING
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { CompassCard } from '@/components/location/CompassCard';
import { GeofenceBanner } from '@/components/location/GeofenceBanner';
import { LocationReadout } from '@/components/location/LocationReadout';
import { LocationStatusMessage } from '@/components/location/LocationStatusMessage';
import { TpsDetailCard } from '@/components/location/TpsDetailCard';
import { TpsListItem } from '@/components/location/TpsListItem';
import { TpsMap } from '@/components/location/TpsMap';
import type { TpsMapHandle } from '@/components/location/tpsMapProps';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useGeofence } from '@/hooks/useGeofence';
import { useNearestTps } from '@/hooks/useNearestTps';
import type { RankedTps } from '@/hooks/useNearestTps';
import { useResponsive } from '@/hooks/useResponsive';
import { useTpsLocations } from '@/hooks/useTpsLocations';
import { useUserLocation } from '@/hooks/useUserLocation';
import { openDepositForm } from '@/lib/navigation/depositForm';
import { locationService } from '@/services/LocationService';

// 1.2 EXPORT DEFAULT FUNCTION
export default function LocationScreen() {
  // 2.1 STATE
  const { isDesktop, contentMaxWidth, bottomInset } = useResponsive();
  // Akurasi tinggi HANYA di layar peta; berhenti saat pindah tab atau app ke background.
  const { location, coordinate, accuracyM, placeName, status, canAskAgain, error, isTracking, refresh } =
    useUserLocation('high');
  const tps = useTpsLocations();
  const { rankedPoints, nearest } = useNearestTps(coordinate, tps.points);
  const geofence = useGeofence(coordinate, tps.points);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [routeError, setRouteError] = useState('');
  const mapRef = useRef<TpsMapHandle>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  /** Posisi peta di dalam ScrollView, untuk menggulir ke peta saat item daftar ditekan. */
  const rowY = useRef(0);
  const mapY = useRef(0);

  // `?tpsId=&t=` dari Beranda (ketuk baris TPS terdekat): pilih TPS itu setelah daftar dimuat.
  // `t` selalu baru, jadi mengetuk TPS yang sama dua kali tetap memilihnya lagi.
  const { tpsId: tpsParam, t: tapId } = useLocalSearchParams<{ tpsId?: string; t?: string }>();
  const requestKey = tpsParam ? `${tpsParam}-${tapId ?? ''}` : null;
  const [handledKey, setHandledKey] = useState<string | null>(null);
  const requestedPoint = tps.points.find((point) => String(point.id) === tpsParam) ?? null;
  if (requestKey && requestKey !== handledKey && requestedPoint) {
    setHandledKey(requestKey);
    setSelectedId(requestedPoint.id);
    setRouteError('');
  }
  useEffect(() => {
    if (!handledKey || !requestedPoint) return;
    // Tunggu tata letak peta selesai sebelum menggulir dan memusatkan peta.
    const timer = setTimeout(() => {
      mapRef.current?.focusOn(requestedPoint);
      scrollRef.current?.scrollTo({ y: rowY.current + mapY.current, animated: true });
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya saat permintaan baru diterima
  }, [handledKey]);

  // 2.2 FUNCTION
  function selectPoint(id: number) {
    const point = tps.points.find((item) => item.id === id);
    if (!point) return;
    setSelectedId(id);
    setRouteError('');
    mapRef.current?.focusOn(point);
    scrollRef.current?.scrollTo({ y: rowY.current + mapY.current, animated: true });
  }

  function focusMyLocation() {
    setSelectedId(null);
    if (coordinate) mapRef.current?.focusOn(coordinate);
    else void refresh();
  }

  async function openRoute(point: RankedTps) {
    setRouteError('');
    try {
      await locationService.openRoute(point, coordinate);
    } catch (openError) {
      setRouteError(openError instanceof Error ? openError.message : 'Google Maps tidak dapat dibuka.');
    }
  }

  // 2.3 CONDITIONAL RENDERING
  const selected = rankedPoints.find((point) => point.id === selectedId) ?? null;
  const nearestId = nearest?.id ?? null;
  const activeTps = geofence.activeTps;

  const tpsList =
    tps.status === 'loading' ? (
      <ActivityIndicator color={Colors.primary} style={styles.block} />
    ) : tps.status === 'error' ? (
      <View style={styles.block}>
        <Text accessibilityRole="alert" style={styles.error}>{tps.error}</Text>
        <Button onPress={tps.retry} style={styles.retry}>
          Coba Lagi
        </Button>
      </View>
    ) : rankedPoints.length === 0 ? (
      <Text style={styles.empty}>Belum ada titik setor aktif.</Text>
    ) : (
      <View style={styles.list}>
        {rankedPoints.map((point) => (
          <TpsListItem
            key={point.id}
            point={point}
            isNearest={point.id === nearestId}
            isSelected={point.id === selectedId}
            isInside={geofence.insideIds.has(point.id)}
            onPress={() => selectPoint(point.id)}
          />
        ))}
      </View>
    );

  // 2.4 MAIN RENDER
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { maxWidth: contentMaxWidth, paddingBottom: bottomInset }]}>
        <Text style={styles.eyebrow}>JELAJAHI SEKITARMU</Text>
        <Text accessibilityRole="header" style={styles.title}>Titik setor terdekat</Text>
        <Text style={styles.subtitle}>Pilih titik yang paling nyaman untuk setor sampahmu.</Text>

        {activeTps && (
          <View style={styles.block}>
            <GeofenceBanner tps={activeTps} onDeposit={() => openDepositForm(activeTps.id)} onDismiss={geofence.dismiss} />
          </View>
        )}

        {/* Posisi user: penjelasan izin / status / alamat + koordinat + akurasi. */}
        <View style={styles.positionCard}>
          <View style={styles.positionHeader}>
            <MaterialCommunityIcons name="crosshairs-gps" size={18} color={Colors.primary} />
            <Text style={styles.positionTitle}>Posisimu</Text>
            {isTracking && <Text style={styles.live}>● Memantau</Text>}
          </View>
          <LocationStatusMessage status={status} error={error} canAskAgain={canAskAgain} onRetry={() => void refresh()} />
          {location && <LocationReadout coords={location.coords} accuracyM={accuracyM} placeName={placeName} />}
        </View>

        {/* Desktop: peta di kiri, kompas + daftar titik di kanan. HP/tablet: bertumpuk. */}
        <View
          style={isDesktop ? styles.desktopRow : undefined}
          onLayout={(event) => {
            rowY.current = event.nativeEvent.layout.y;
          }}>
          <View style={isDesktop ? styles.mapColumn : undefined}>
            {!isDesktop && <CompassCard />}
            <View
              onLayout={(event) => {
                mapY.current = event.nativeEvent.layout.y;
              }}>
              <TpsMap
                ref={mapRef}
                points={tps.points}
                userCoordinate={coordinate}
                nearestId={nearestId}
                selectedId={selectedId}
                onSelect={selectPoint}
                style={isDesktop ? styles.mapDesktop : styles.map}
              />
              {Platform.OS !== 'web' && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Posisi saya: pusatkan peta ke lokasimu"
                  onPress={focusMyLocation}
                  style={styles.myLocation}>
                  <MaterialCommunityIcons name="crosshairs-gps" size={18} color={Colors.primary} />
                  <Text style={styles.myLocationText}>Posisi saya</Text>
                </Pressable>
              )}
            </View>
            {selected && (
              <TpsDetailCard
                point={selected}
                onDeposit={() => openDepositForm(selected.id)}
                onRoute={() => void openRoute(selected)}
                onClose={() => setSelectedId(null)}
              />
            )}
            {routeError ? <Text accessibilityRole="alert" style={styles.error}>{routeError}</Text> : null}
          </View>

          <View style={isDesktop ? styles.listColumn : undefined}>
            {isDesktop && <CompassCard />}

            <View style={styles.listHeading}>
              <Text style={styles.listTitle}>Bank sampah dan TPS</Text>
              <Text style={styles.count}>{rankedPoints.length} titik</Text>
            </View>
            {tpsList}
            <Text style={styles.note}>
              Jarak dihitung garis lurus (rumus Haversine), bukan jarak jalan. Lingkaran di peta adalah area pengingat
              setor tiap titik.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: Spacing.xl, paddingTop: Spacing.xl },
  desktopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.xl },
  mapColumn: { flex: 3 },
  listColumn: { flex: 2 },
  positionCard: {
    marginTop: Spacing.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
  },
  positionHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  positionTitle: { flex: 1, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  live: { color: Colors.primary, fontFamily: FontFamily.medium, fontSize: FontSize.caption },
  map: { height: 280, marginTop: Spacing.xl },
  mapDesktop: { height: 460, marginTop: Spacing.xl },
  myLocation: {
    position: 'absolute',
    top: Spacing.xl + Spacing.sm,
    left: Spacing.sm,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    elevation: 4,
  },
  myLocationText: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
  block: { marginTop: Spacing.lg },
  error: { marginTop: Spacing.sm, color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
  retry: { marginTop: Spacing.sm },
  empty: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small },
  eyebrow: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption, letterSpacing: 1.2 },
  title: { marginTop: Spacing.sm, color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.hero },
  subtitle: { marginTop: Spacing.sm, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 20 },
  listHeading: { marginTop: Spacing.xl, marginBottom: Spacing.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  listTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  count: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small },
  list: { gap: Spacing.md },
  note: { marginTop: Spacing.lg, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 18 },
});
