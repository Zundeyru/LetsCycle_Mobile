import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';

import { FontFamily, FontSize, MAX_FONT_SCALE, Radius, Spacing, Tone, type ToneName } from '@/constants/theme';

interface StatusChipProps {
  label: string;
  tone: ToneName;
  style?: StyleProp<TextStyle>;
}

/**
 * Chip status bersama (Week 14): pesanan, produk, setoran, akun. Lima nada sama dengan web:
 * success (selesai), process (diproses/dikirim), warning (menunggu), danger (batal/ditolak), draft (nonaktif).
 */
export function StatusChip({ label, tone, style }: StatusChipProps) {
  const colors = Tone[tone];
  return (
    <Text
      maxFontSizeMultiplier={MAX_FONT_SCALE.tight}
      numberOfLines={1}
      style={[styles.chip, { backgroundColor: colors.bg, color: colors.fg }, style]}>
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.caption,
  },
});
