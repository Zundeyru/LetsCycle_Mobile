import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';

interface MapUnavailableProps {
  message: string;
  icon?: ComponentProps<typeof MaterialCommunityIcons>['name'];
  style?: StyleProp<ViewStyle>;
}

/** Pengganti peta: di web, dan di APK Android yang dibuat tanpa kunci Google Maps (lihat mapsAvailability.ts). */
export function MapUnavailable({ message, icon = 'map-outline', style }: MapUnavailableProps) {
  return (
    <View style={[styles.container, style]}>
      <MaterialCommunityIcons name={icon} size={34} color={Colors.primary} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, padding: Spacing.xl, borderRadius: Radius.lg, backgroundColor: Colors.primaryLight },
  text: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 20, textAlign: 'center' },
});
