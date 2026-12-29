import { useRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { TextInputRef } from '@/components/common/Input';
import { EMAIL_OTP_MAX_LENGTH } from '@/constants/env';
import { Colors, FontFamily, FontSize, MAX_FONT_SCALE, Radius, Spacing } from '@/constants/theme';

interface OtpCodeInputProps {
  value: string;
  onChange: (digits: string) => void;
  /** Jumlah kotak (panjang kode yang diharapkan). Kode tempelan yang lebih panjang menambah kotak. */
  length: number;
  disabled?: boolean;
  hasError?: boolean;
}

/**
 * Kotak kode per digit (Fase 1). Satu TextInput tersembunyi menerima ketikan & TEMPEL sekaligus
 * (autofill "one-time-code" di iOS/Android ikut bekerja); kotak di atasnya hanya tampilan.
 */
export function OtpCodeInput({ value, onChange, length, disabled, hasError }: OtpCodeInputProps) {
  const inputRef = useRef<TextInputRef>(null);
  const boxes = Math.max(length, value.length);
  const activeIndex = Math.min(value.length, boxes - 1);

  return (
    <Pressable
      accessible={false}
      onPress={() => inputRef.current?.focus()}
      style={styles.row}>
      {Array.from({ length: boxes }, (_, index) => {
        const digit = value[index] ?? '';
        const active = !disabled && index === activeIndex && value.length < boxes;
        return (
          <View
            key={index}
            importantForAccessibility="no-hide-descendants"
            style={[styles.box, boxes > 8 && styles.boxNarrow, active && styles.boxActive, hasError && styles.boxError]}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={styles.digit}>
              {digit}
            </Text>
          </View>
        );
      })}
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, EMAIL_OTP_MAX_LENGTH))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={EMAIL_OTP_MAX_LENGTH}
        editable={!disabled}
        autoFocus
        caretHidden
        accessibilityLabel={`Kode konfirmasi ${length} digit dari email`}
        style={styles.hiddenInput}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm, marginTop: Spacing.xl },
  box: {
    width: 46,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  boxNarrow: { width: 34 },
  boxActive: { borderColor: Colors.primary },
  boxError: { borderColor: Colors.danger },
  digit: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.display },
  // Tetap bisa fokus & menerima tempelan, tetapi tidak terlihat (kotak di atas yang tampil).
  hiddenInput: { position: 'absolute', width: '100%', height: '100%', opacity: 0.01, color: 'transparent' },
});
