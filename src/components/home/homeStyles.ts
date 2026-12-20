import { StyleSheet } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';

/** Gaya bersama kartu Beranda (sama dengan web): putih, border #E1E8DC, radius 20, padding 16. */
export const homeStyles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  divider: { height: 1, backgroundColor: Colors.border },
  muted: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 20 },
  pressed: { opacity: 0.72 },
});
