import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import type { PressableProps, ViewStyle } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing, MAX_FONT_SCALE } from '@/constants/theme';

interface ButtonProps extends PropsWithChildren, Omit<PressableProps, 'style' | 'children'> {
  /**
   * primary (aksi utama), secondary (garis hijau), danger (hapus/batal), ghost (tautan teks).
   * light/orange/outline dipertahankan untuk layar lama (outline = secondary).
   */
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'light' | 'orange' | 'outline';
  /** md = 44 px (dalam kartu), lg = 50 px (aksi utama layar). */
  size?: 'md' | 'lg';
  loading?: boolean;
  style?: ViewStyle;
}

/** Varian berlatar terang: label & spinner hijau. */
const DARK_LABEL = new Set(['light', 'outline', 'secondary', 'ghost']);

export function Button({
  children,
  variant = 'primary',
  size = 'lg',
  loading = false,
  disabled,
  style,
  ...props
}: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        size === 'md' && styles.md,
        styles[variant],
        (disabled || loading) && styles.disabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}
      {...props}>
      {loading ? (
        <ActivityIndicator color={DARK_LABEL.has(variant) ? Colors.primary : Colors.surface} />
      ) : (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE.normal} style={[styles.label, DARK_LABEL.has(variant) && styles.lightLabel, variant === 'danger' && styles.dangerLabel]}>{children}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: Colors.primary },
  light: { backgroundColor: Colors.surface },
  orange: { backgroundColor: Colors.orange },
  outline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: Colors.primary },
  secondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: Colors.primary },
  danger: { backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.danger },
  ghost: { backgroundColor: 'transparent', paddingHorizontal: Spacing.md },
  md: { minHeight: 44, paddingHorizontal: Spacing.lg },
  label: { color: Colors.surface, fontSize: FontSize.body, fontFamily: FontFamily.semiBold },
  lightLabel: { color: Colors.primary },
  dangerLabel: { color: Colors.danger },
  disabled: { opacity: 0.65 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
});
