import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';

import { homeStyles } from './homeStyles';

/** Pesan error kecil per bagian + tombol "Coba lagi" (bagian lain tetap tampil). */
export function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.row}>
      <Text accessibilityRole="alert" style={styles.text}>
        {message}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Coba lagi"
        onPress={onRetry}
        style={({ pressed }) => [styles.button, pressed && homeStyles.pressed]}>
        <Text style={styles.buttonText}>Coba lagi</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  text: { flex: 1, color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  button: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: Radius.sm,
    backgroundColor: Colors.primarySoft,
  },
  buttonText: { color: Colors.primaryDark, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
});
