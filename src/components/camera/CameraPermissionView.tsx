/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.3 CONDITIONAL RENDERING
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { openAppSettings } from '@/lib/device/openSettings';

interface CameraPermissionViewProps {
  canAskAgain: boolean;
  /** Penjelasan kenapa kamera dibutuhkan; default untuk foto sampah. */
  description?: string;
  error?: string;
  onRequest(): void;
  onClose(): void;
}

// 1.2 EXPORT FUNCTION
export function CameraPermissionView({
  canAskAgain,
  description = 'LetCycle memakai kamera untuk memotret sampah yang ingin kamu pilah atau setor.',
  error,
  onRequest,
  onClose,
}: CameraPermissionViewProps) {
  // 2.3 CONDITIONAL RENDERING
  // Bila pengguna sudah menolak permanen, sistem tidak akan menampilkan dialog lagi.
  const mustOpenSettings = !canAskAgain && Platform.OS !== 'web';

  // 2.4 MAIN RENDER
  return (
    <View style={styles.container}>
      <View style={styles.icon}>
        <MaterialCommunityIcons name="camera-outline" size={34} color={Colors.primary} />
      </View>
      <Text style={styles.title}>Izinkan akses kamera</Text>
      <Text style={styles.description}>
        {mustOpenSettings
          ? 'Akses kamera sebelumnya ditolak. Aktifkan lewat Pengaturan agar bisa memakai kamera.'
          : description}
      </Text>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <View style={styles.actions}>
        {mustOpenSettings ? (
          <Button onPress={() => void openAppSettings()}>Buka Pengaturan</Button>
        ) : (
          <Button onPress={onRequest}>Izinkan Kamera</Button>
        )}
        <Button variant="outline" onPress={onClose}>
          Nanti saja
        </Button>
      </View>
    </View>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.caption, textAlign: 'center' },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
    backgroundColor: Colors.background,
  },
  icon: {
    width: 72,
    height: 72,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
  },
  title: { color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.display, textAlign: 'center' },
  description: {
    maxWidth: 320,
    color: Colors.secondaryText,
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    lineHeight: 19,
    textAlign: 'center',
  },
  actions: { alignSelf: 'stretch', maxWidth: 360, width: '100%', marginTop: Spacing.lg, gap: Spacing.md, alignItems: 'stretch' },
});
