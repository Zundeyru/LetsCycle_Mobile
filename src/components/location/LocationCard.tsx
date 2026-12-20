/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { LocationReadout } from '@/components/location/LocationReadout';
import { LocationStatusMessage } from '@/components/location/LocationStatusMessage';
import { Colors, FontFamily, Radius, Spacing } from '@/constants/theme';
import type { RankedTps } from '@/hooks/useNearestTps';
import type { useUserLocation } from '@/hooks/useUserLocation';
import { formatDistance } from '@/lib/location/distance';

type LocationCardProps = ReturnType<typeof useUserLocation> & { nearest: RankedTps | null };

// 1.2 EXPORT FUNCTION
/** Kartu "Lokasi Kamu" di Beranda: alamat, koordinat + akurasi, dan TPS terdekat. */
export function LocationCard({ location, accuracyM, placeName, status, canAskAgain, error, refresh, nearest }: LocationCardProps) {
  // 2.4 MAIN RENDER
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <MaterialCommunityIcons name="crosshairs-gps" size={18} color={Colors.primary} />
        <Text style={styles.title}>Lokasi Kamu</Text>
        {status === 'ready' && (
          <Pressable accessibilityRole="button" hitSlop={10} onPress={() => void refresh()}>
            <Text style={styles.refresh}>Perbarui</Text>
          </Pressable>
        )}
      </View>

      <LocationStatusMessage status={status} error={error} canAskAgain={canAskAgain} onRetry={() => void refresh()} />

      {location && <LocationReadout coords={location.coords} accuracyM={accuracyM} placeName={placeName} />}

      {nearest && nearest.distanceKm !== null && (
        <View style={styles.nearest}>
          <Text style={styles.nearestLabel}>TPS TERDEKAT</Text>
          <Text style={styles.nearestName}>{nearest.name}</Text>
          <Text style={styles.nearestDistance}>{formatDistance(nearest.distanceKm)}</Text>
        </View>
      )}

      <Button onPress={() => router.navigate('/(tabs)/location')}>Lihat di Peta</Button>
    </Card>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  card: { gap: Spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { flex: 1, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: 15 },
  refresh: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: 13 },
  nearest: { padding: Spacing.md, gap: 2, borderRadius: Radius.sm, backgroundColor: Colors.primaryLight },
  nearestLabel: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: 11, letterSpacing: 1.2 },
  nearestName: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: 14 },
  nearestDistance: { color: Colors.text, fontFamily: FontFamily.body, fontSize: 13 },
});
