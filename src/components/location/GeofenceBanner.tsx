import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import type { TpsDto } from '@/shared/types/tps';

interface GeofenceBannerProps {
  tps: TpsDto;
  onDeposit(): void;
  onDismiss(): void;
}

/** Banner di dalam aplikasi saat user masuk radius geofence sebuah TPS. */
export function GeofenceBanner({ tps, onDeposit, onDismiss }: GeofenceBannerProps) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.banner}>
      <MaterialCommunityIcons name="map-marker-radius" size={24} color={Colors.lime} />
      <View style={styles.copy}>
        <Text style={styles.title}>Kamu berada di area {tps.name}</Text>
        <Text style={styles.body}>Setor sekarang? Buka form setoran dengan lokasi ini terisi otomatis.</Text>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={onDeposit} style={styles.action}>
          <Text style={styles.actionText}>Setor sekarang</Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Tutup pengingat" hitSlop={12} onPress={onDismiss}>
        <MaterialCommunityIcons name="close" size={20} color={Colors.surface} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    backgroundColor: Colors.forest,
  },
  copy: { flex: 1, gap: Spacing.xs },
  title: { color: Colors.surface, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  body: { color: Colors.surface, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19, opacity: 0.9 },
  action: {
    alignSelf: 'flex-start',
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Colors.lime,
  },
  actionText: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
});
