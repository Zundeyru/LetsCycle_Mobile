import { StyleSheet, Text } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing, MAX_FONT_SCALE } from '@/constants/theme';

/** Angka kecil di pojok ikon (notifikasi belum dibaca). Tidak tampil bila 0. */
export function UnreadBadge({ count, style }: { count: number; style?: object }) {
  if (count <= 0) return null;
  return (
    <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.badge, style]} accessibilityElementsHidden importantForAccessibility="no">
      {count > 99 ? '99+' : count}
    </Text>
  );
}

const styles = StyleSheet.create({
  badge: {
    minWidth: 18,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    backgroundColor: Colors.orange,
    color: Colors.surface,
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.caption,
    lineHeight: 18,
    textAlign: 'center',
  },
});
