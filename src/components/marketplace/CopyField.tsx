import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Clipboard from 'expo-clipboard';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { toast } from '@/lib/ui/toast';

interface CopyFieldProps {
  label: string;
  value: string;
}

/** Baris "label + nilai" dengan tombol salin (nomor pesanan, nomor pelacakan). */
export function CopyField({ label, value }: CopyFieldProps) {
  const copy = async () => {
    await Clipboard.setStringAsync(value);
    toast.success(`${label} disalin.`);
  };
  return (
    <View style={styles.row}>
      <View style={styles.copy}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value} selectable>
          {value}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Salin ${label.toLowerCase()} ${value}`}
        hitSlop={8}
        onPress={() => void copy()}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="content-copy" size={16} color={Colors.primary} />
        <Text style={styles.buttonText}>Salin</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  copy: { flex: 1, gap: 2 },
  label: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  value: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primaryLight,
  },
  pressed: { opacity: 0.8 },
  buttonText: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
});
