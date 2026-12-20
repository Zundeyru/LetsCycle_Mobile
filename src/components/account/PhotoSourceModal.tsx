/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.1 STATE
 *     2.2 FUNCTION
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import { useRef } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';

interface PhotoSourceModalProps {
  visible: boolean;
  onClose(): void;
  onTakePhoto(): void;
  onPickFromGallery(): void;
  /** Judul sheet; default untuk foto profil. */
  title?: string;
}

// 1.2 EXPORT FUNCTION
/** Bottom sheet pilihan sumber foto (profil, produk). */
export function PhotoSourceModal({ visible, onClose, onTakePhoto, onPickFromGallery, title = 'Ganti foto profil' }: PhotoSourceModalProps) {
  // 2.1 STATE
  const insets = useSafeAreaInsets();
  const pendingAction = useRef<(() => void) | null>(null);

  // 2.2 FUNCTION
  // iOS tidak bisa membuka kamera/galeri selagi Modal masih menutup, jadi tunggu onDismiss.
  function choose(action: () => void) {
    onClose();
    if (Platform.OS === 'ios') pendingAction.current = action;
    else action();
  }

  function runPendingAction() {
    pendingAction.current?.();
    pendingAction.current = null;
  }

  // 2.4 MAIN RENDER
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onDismiss={runPendingAction}>
      <View style={styles.overlay}>
        <Pressable accessibilityLabel="Tutup pilihan foto" style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
          <Text style={styles.title}>{title}</Text>
          <Button onPress={() => choose(onTakePhoto)}>Ambil Foto</Button>
          <Button onPress={() => choose(onPickFromGallery)}>Pilih dari Galeri</Button>
          <Button variant="light" onPress={onClose}>
            Batal
          </Button>
        </View>
      </View>
    </Modal>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', inset: 0, backgroundColor: 'rgba(23, 74, 74, 0.45)' },
  sheet: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    gap: Spacing.sm,
    padding: Spacing.xl,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    backgroundColor: Colors.background,
  },
  title: { marginBottom: Spacing.sm, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title, textAlign: 'center' },
});
