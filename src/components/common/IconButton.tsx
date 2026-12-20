import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Colors, Radius } from '@/constants/theme';

interface IconButtonProps {
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  /** Wajib: dibacakan pembaca layar (tombol ikon tidak punya teks). */
  accessibilityLabel: string;
  onPress: () => void;
  color?: string;
  /** Latar lembut hijau (default) atau transparan. */
  tone?: 'soft' | 'plain';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Tombol ikon bersama: area sentuh 44×44 (Week 14), ikon garis 22 px, label aksesibilitas wajib. */
export function IconButton({ icon, accessibilityLabel, onPress, color = Colors.primaryDark, tone = 'soft', disabled, style }: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      android_ripple={{ color: Colors.primarySoft, borderless: true }}
      style={({ pressed }) => [styles.button, tone === 'soft' && styles.soft, (pressed || disabled) && styles.dim, style]}>
      <MaterialCommunityIcons name={icon} size={22} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  soft: { backgroundColor: Colors.primarySoft },
  dim: { opacity: 0.6 },
});
