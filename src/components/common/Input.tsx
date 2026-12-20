import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';

/** Tipe ref TextInput (RN 0.88: instance komponen, bukan kelas TextInput). */
export type TextInputRef = ComponentRef<typeof TextInput>;

interface InputProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  /** React 19: ref diteruskan sebagai prop biasa, untuk memindah fokus ke input berikutnya. */
  ref?: Ref<TextInputRef>;
}

export function Input({ label, error, secureTextEntry, ref, ...props }: InputProps) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isSecure = secureTextEntry && !isPasswordVisible;

  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.field, error ? styles.errorField : undefined]}>
        <TextInput
          ref={ref}
          style={styles.input}
          placeholderTextColor={Colors.secondaryText}
          autoCapitalize="none"
          secureTextEntry={isSecure}
          {...props}
        />
        {secureTextEntry && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isPasswordVisible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            onPress={() => setIsPasswordVisible((visible) => !visible)}
            hitSlop={10}>
            <Text style={styles.toggle}>{isPasswordVisible ? 'Sembunyikan' : 'Lihat'}</Text>
          </Pressable>
        )}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.sm },
  label: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  field: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  errorField: { borderColor: Colors.danger },
  input: {
    flex: 1,
    color: Colors.text,
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    paddingVertical: Spacing.md,
  },
  toggle: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.caption },
});
