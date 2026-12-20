/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';

import type { TpsMapProps } from '@/components/location/tpsMapProps';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';

// 1.2 EXPORT FUNCTION
/** Versi web: react-native-maps tidak mendukung web. Android/iOS memakai TpsMap.native.tsx. */
export function TpsMap({ style }: TpsMapProps) {
  // 2.4 MAIN RENDER
  return (
    <View style={[styles.container, style]}>
      <MaterialCommunityIcons name="map-outline" size={32} color={Colors.primary} />
      <Text style={styles.text}>Peta interaktif tersedia di aplikasi Android/iOS. Pilih TPS dari daftar.</Text>
    </View>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    padding: Spacing.xl,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primaryLight,
  },
  text: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, textAlign: 'center' },
});
