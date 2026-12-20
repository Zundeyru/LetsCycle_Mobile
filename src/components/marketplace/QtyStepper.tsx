import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Radius } from '@/constants/theme';

interface QtyStepperProps {
  value: number;
  max: number;
  disabled?: boolean;
  onChange(value: number): void;
  label: string;
}

/** Tombol - jumlah + (target sentuh 44 px). */
export function QtyStepper({ value, max, disabled, onChange, label }: QtyStepperProps) {
  const canDecrease = !disabled && value > 1;
  const canIncrease = !disabled && value < max;
  return (
    <View style={styles.row} accessibilityLabel={`Jumlah ${label}: ${value}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Kurangi jumlah ${label}`}
        disabled={!canDecrease}
        onPress={() => onChange(value - 1)}
        style={[styles.button, !canDecrease && styles.disabled]}>
        <MaterialCommunityIcons name="minus" size={18} color={Colors.forest} />
      </Pressable>
      <Text style={styles.value}>{value}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Tambah jumlah ${label}`}
        disabled={!canIncrease}
        onPress={() => onChange(value + 1)}
        style={[styles.button, !canIncrease && styles.disabled]}>
        <MaterialCommunityIcons name="plus" size={18} color={Colors.forest} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.border },
  button: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.3 },
  value: { minWidth: 28, textAlign: 'center', color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
});
