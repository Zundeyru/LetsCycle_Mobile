import type { ReactNode } from 'react';
import { KeyboardAvoidingView, StyleSheet } from 'react-native';

/**
 * Pembungkus form (Week 14): input & tombol simpan tidak tertutup keyboard.
 * Sesuai panduan Expo (docs.expo.dev/guides/keyboard-handling): Android Expo sudah edge-to-edge sehingga
 * jendela TIDAK mengecil saat keyboard muncul, jadi `behavior="padding"` dipakai di iOS maupun Android.
 * (react-native-keyboard-controller tidak dipakai karena tidak tersedia di Expo Go.)
 */
export function KeyboardAware({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
