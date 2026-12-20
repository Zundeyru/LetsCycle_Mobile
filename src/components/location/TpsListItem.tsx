/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/common/Card';
import { Colors, FontFamily, FontSize, Radius, Spacing, MAX_FONT_SCALE } from '@/constants/theme';
import type { RankedTps } from '@/hooks/useNearestTps';
import { formatDistance } from '@/lib/location/distance';
import { TPS_TYPE_LABEL } from '@/shared/types/tps';

interface TpsListItemProps {
  point: RankedTps;
  isNearest: boolean;
  isSelected: boolean;
  isInside: boolean;
  onPress(): void;
}

export const tpsIcon = (type: RankedTps['type']) => (type === 'bank_sampah' ? 'piggy-bank-outline' : 'delete-variant');

// 1.2 EXPORT FUNCTION
export function TpsListItem({ point, isNearest, isSelected, isInside, onPress }: TpsListItemProps) {
  const distance = point.distanceKm !== null ? formatDistance(point.distanceKm) : null;

  // 2.4 MAIN RENDER
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={isSelected}
      accessibilityLabel={`${point.name}${distance ? `, ${distance}` : ''}${isNearest ? ', terdekat' : ''}. Lihat detail`}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}>
      <Card style={{ ...styles.card, ...(isNearest && styles.nearest), ...(isSelected && styles.selected) }}>
        <View style={styles.icon}>
          <MaterialCommunityIcons name={tpsIcon(point.type)} size={22} color={Colors.primary} />
        </View>
        <View style={styles.copy}>
          <View style={styles.badges}>
            {isNearest && <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.badge, styles.badgeNearest]}>TERDEKAT</Text>}
            {isInside && <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.badge, styles.badgeInside]}>KAMU DI SINI</Text>}
          </View>
          <Text style={styles.name}>{point.name}</Text>
          <Text style={styles.detail}>
            {TPS_TYPE_LABEL[point.type]} · {point.address}
          </Text>
          <Text style={styles.detail}>Menerima: {point.acceptedWaste.join(', ') || '-'}</Text>
          <Text style={styles.hours}>{point.openHours}</Text>
        </View>
        {distance && <Text style={styles.distance}>{distance}</Text>}
      </Card>
    </Pressable>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderWidth: 2, borderColor: 'transparent' },
  nearest: { backgroundColor: Colors.primaryLight },
  selected: { borderColor: Colors.primary },
  icon: { width: 44, height: 44, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.surface },
  copy: { flex: 1, gap: 3 },
  badges: { flexDirection: 'row', gap: Spacing.xs },
  badge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.caption,
  },
  badgeNearest: { backgroundColor: Colors.lime, color: Colors.forest },
  badgeInside: { backgroundColor: Colors.forest, color: Colors.surface },
  name: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  detail: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 17 },
  hours: { color: Colors.primary, fontFamily: FontFamily.medium, fontSize: FontSize.caption },
  distance: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
});
