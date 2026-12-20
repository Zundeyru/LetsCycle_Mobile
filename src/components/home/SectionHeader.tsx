import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';

import { homeStyles } from './homeStyles';

interface SectionHeaderProps {
  title: string;
  linkLabel?: string;
  /** Penjelasan untuk pembaca layar, mis. "Buka riwayat setoran". */
  linkAccessibilityLabel?: string;
  onPressLink?: () => void;
}

/** Judul bagian Beranda + tautan kecil di kanan ("Riwayat", "Buka peta", "Lihat semua"). */
export function SectionHeader({ title, linkLabel, linkAccessibilityLabel, onPressLink }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {linkLabel && onPressLink ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={linkAccessibilityLabel ?? linkLabel}
          hitSlop={8}
          onPress={onPressLink}
          style={({ pressed }) => [styles.link, pressed && homeStyles.pressed]}>
          <Text style={styles.linkText}>{linkLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  title: { flexShrink: 1, color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { color: Colors.primaryDark, fontFamily: FontFamily.medium, fontSize: FontSize.body },
});
