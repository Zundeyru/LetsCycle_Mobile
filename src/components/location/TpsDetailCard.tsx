/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import type { RankedTps } from '@/hooks/useNearestTps';
import { formatDistance } from '@/lib/location/distance';
import { TPS_TYPE_LABEL } from '@/shared/types/tps';

interface TpsDetailCardProps {
  point: RankedTps;
  onDeposit(): void;
  onRoute(): void;
  onClose(): void;
}

function InfoRow({ icon, children }: { icon: ComponentProps<typeof MaterialCommunityIcons>['name']; children: string }) {
  return (
    <View style={styles.row}>
      <MaterialCommunityIcons name={icon} size={16} color={Colors.primary} style={styles.rowIcon} />
      <Text style={styles.text}>{children}</Text>
    </View>
  );
}

// 1.2 EXPORT FUNCTION
/** Ringkasan TPS yang dipilih dari marker atau daftar: jam buka, jenis sampah, aksi setor & rute. */
export function TpsDetailCard({ point, onDeposit, onRoute, onClose }: TpsDetailCardProps) {
  const phone = point.phone;

  // 2.4 MAIN RENDER
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.type}>{TPS_TYPE_LABEL[point.type].toUpperCase()}</Text>
          <Text accessibilityRole="header" style={styles.name}>{point.name}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Tutup detail" hitSlop={12} onPress={onClose}>
          <MaterialCommunityIcons name="close" size={22} color={Colors.secondaryText} />
        </Pressable>
      </View>
      <InfoRow icon="map-marker-outline">{`${point.address}, ${point.city}`}</InfoRow>
      <InfoRow icon="clock-outline">{point.openHours}</InfoRow>
      <InfoRow icon="recycle">{`Menerima: ${point.acceptedWaste.join(', ') || '-'}`}</InfoRow>
      {point.distanceKm !== null && (
        <InfoRow icon="map-marker-distance">{`${formatDistance(point.distanceKm)} dari posisimu (garis lurus)`}</InfoRow>
      )}
      {phone && (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Telepon ${point.name}, ${phone}`}
          onPress={() => void Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`)}
          style={styles.row}>
          <MaterialCommunityIcons name="phone-outline" size={16} color={Colors.primary} style={styles.rowIcon} />
          <Text style={[styles.text, styles.link]}>{phone}</Text>
        </Pressable>
      )}
      <View style={styles.actions}>
        <Button style={styles.action} onPress={onDeposit}>
          Setor di sini
        </Button>
        <Button style={{ ...styles.action, ...styles.secondary }} onPress={onRoute}>
          Rute
        </Button>
      </View>
    </Card>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  card: { marginTop: Spacing.lg, gap: Spacing.sm, borderWidth: 2, borderColor: Colors.primary },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  headerCopy: { flex: 1, gap: 2 },
  type: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption, letterSpacing: 1 },
  name: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  rowIcon: { marginTop: 1 },
  text: { flex: 1, color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  link: { color: Colors.primary, textDecorationLine: 'underline' },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  action: { flex: 1 },
  secondary: { backgroundColor: Colors.forest },
});
