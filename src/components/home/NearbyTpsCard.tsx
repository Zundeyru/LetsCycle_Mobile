import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Fragment } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing, Tone } from '@/constants/theme';
import type { Section } from '@/hooks/useHomeDashboard';
import type { RankedTps } from '@/hooks/useNearestTps';
import { formatDistance } from '@/lib/location/distance';
import { openState } from '@/lib/tps/openHours';

import { homeStyles } from './homeStyles';
import { SectionError } from './SectionError';
import { SectionHeader } from './SectionHeader';
import { SkeletonBlock } from './SkeletonBlock';

interface NearbyTpsCardProps {
  tps: Section<RankedTps[]>;
  /** Izin lokasi belum diberikan: tampilkan ajakan "Aktifkan" (tidak meminta izin otomatis). */
  needsLocation: boolean;
  onEnableLocation: () => void;
  onOpenMap: () => void;
  onOpenTps: (id: number) => void;
  onRetry: () => void;
}

export function NearbyTpsCard({ tps, needsLocation, onEnableLocation, onOpenMap, onOpenTps, onRetry }: NearbyTpsCardProps) {
  return (
    <View style={homeStyles.card}>
      <SectionHeader title="TPS terdekat" linkLabel="Buka peta" linkAccessibilityLabel="Buka peta lokasi TPS" onPressLink={onOpenMap} />

      {needsLocation && tps.status === 'success' && (tps.data?.length ?? 0) > 0 && (
        <View style={styles.locationHint}>
          <MaterialCommunityIcons name="crosshairs-gps" size={18} color={Colors.primaryDark} />
          <Text style={styles.locationText}>Aktifkan lokasi untuk melihat jarak</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Aktifkan lokasi"
            onPress={onEnableLocation}
            style={({ pressed }) => [styles.enable, pressed && homeStyles.pressed]}>
            <Text style={styles.enableText}>Aktifkan</Text>
          </Pressable>
        </View>
      )}

      {tps.status === 'loading' ? (
        <View style={styles.list}>
          {[0, 1, 2].map((index) => (
            <View key={index} style={styles.row}>
              <SkeletonBlock width={44} height={44} radius={12} />
              <View style={styles.copy}>
                <SkeletonBlock width="65%" height={14} />
                <SkeletonBlock width="45%" height={12} />
              </View>
            </View>
          ))}
        </View>
      ) : tps.status === 'error' ? (
        <SectionError message={tps.error ?? 'Daftar TPS belum bisa dimuat.'} onRetry={onRetry} />
      ) : !tps.data?.length ? (
        <Text style={homeStyles.muted}>Belum ada titik setor aktif.</Text>
      ) : (
        <View>
          {tps.data.map((point) => (
            <Fragment key={point.id}>
              <View style={homeStyles.divider} />
              <TpsRow point={point} onPress={() => onOpenTps(point.id)} />
            </Fragment>
          ))}
        </View>
      )}
    </View>
  );
}

function TpsRow({ point, onPress }: { point: RankedTps; onPress: () => void }) {
  const state = openState(point.openHours);
  const distance = point.distanceKm !== null ? formatDistance(point.distanceKm) : null;
  const accepted = point.acceptedWaste.join(', ');
  const hours = state?.label ?? point.openHours;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[point.name, distance && `berjarak ${distance}`, hours, accepted && `menerima ${accepted}`].filter(Boolean).join(', ')}
      accessibilityHint="Buka detail TPS di peta"
      onPress={onPress}
      style={({ pressed }) => [styles.row, styles.tappable, pressed && homeStyles.pressed]}>
      <View style={styles.pin}>
        <MaterialCommunityIcons name="map-marker-outline" size={22} color={Tone.process.fg} />
      </View>
      <View style={styles.copy}>
        <Text numberOfLines={1} style={styles.name}>
          {point.name}
        </Text>
        {accepted ? (
          <Text numberOfLines={1} style={styles.accepted}>
            {accepted}
          </Text>
        ) : null}
      </View>
      <View style={styles.side}>
        {distance && <Text style={styles.distance}>{distance}</Text>}
        <Text numberOfLines={2} style={[styles.hours, state ? (state.open ? styles.open : styles.closed) : styles.unknown]}>
          {hours}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: 14, marginTop: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  tappable: { minHeight: 64, paddingVertical: 10 },
  pin: { width: 44, height: 44, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: Tone.process.bg },
  copy: { flex: 1, gap: Spacing.xs },
  name: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  accepted: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  side: { alignItems: 'flex-end', gap: 2, maxWidth: '38%' },
  distance: { color: Colors.primaryDark, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  hours: { fontFamily: FontFamily.medium, fontSize: FontSize.caption, textAlign: 'right' },
  open: { color: Colors.primaryDark },
  closed: { color: Colors.closed },
  unknown: { color: Colors.textSecondary },
  locationHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
    paddingLeft: Spacing.md,
    paddingVertical: Spacing.xs,
    paddingRight: Spacing.xs,
    borderRadius: Radius.sm,
    backgroundColor: Colors.primarySoft,
  },
  locationText: { flex: 1, color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.small },
  enable: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 10, backgroundColor: Colors.primary },
  enableText: { color: Colors.surface, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
});
