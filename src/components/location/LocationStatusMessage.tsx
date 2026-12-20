/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.3 CONDITIONAL RENDERING
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import type { LocationStatus } from '@/hooks/useUserLocation';
import { openAppSettings } from '@/lib/device/openSettings';

interface LocationStatusMessageProps {
  status: LocationStatus;
  error: string;
  canAskAgain: boolean;
  onRetry(): void;
}

// 1.2 EXPORT FUNCTION
/** Tampilan saat lokasi masih dimuat, belum diizinkan, ditolak, atau gagal. Tidak tampil bila sudah berhasil. */
export function LocationStatusMessage({ status, error, canAskAgain, onRetry }: LocationStatusMessageProps) {
  // 2.3 CONDITIONAL RENDERING
  if (status === 'ready') return null;

  if (status === 'loading') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={Colors.primary} />
        <Text style={styles.muted}>Mengambil lokasimu...</Text>
      </View>
    );
  }

  // Penjelasan sebelum dialog izin sistem muncul.
  if (status === 'prompt') {
    return (
      <View style={styles.container}>
        <Text style={styles.explain}>
          LetCycle memakai lokasimu hanya saat aplikasi dibuka, untuk menampilkan jarak ke TPS dan bank sampah
          terdekat serta mengingatkanmu saat berada di dekat titik setor. Lokasimu tidak disimpan di server.
        </Text>
        <Button onPress={onRetry}>Izinkan Akses Lokasi</Button>
      </View>
    );
  }

  // Bila ditolak permanen, dialog izin tidak muncul lagi: sediakan jalan ke Pengaturan.
  const mustOpenSettings = status === 'denied' && !canAskAgain && Platform.OS !== 'web';

  // 2.4 MAIN RENDER
  return (
    <View style={styles.container}>
      <Text accessibilityRole="alert" style={styles.warning}>
        {status === 'denied'
          ? mustOpenSettings
            ? 'Izin lokasi ditolak. Buka Pengaturan > Izin > Lokasi, lalu pilih "Izinkan saat aplikasi digunakan".'
            : 'Izin lokasi ditolak. Daftar TPS tetap bisa dilihat, tetapi jarak tidak dapat dihitung.'
          : error}
      </Text>
      {mustOpenSettings ? (
        <Button onPress={() => void openAppSettings()}>Buka Pengaturan</Button>
      ) : (
        <Button onPress={onRetry}>Coba Lagi</Button>
      )}
    </View>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  loading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  container: { gap: Spacing.sm },
  muted: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small },
  explain: { color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 20 },
  warning: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
});
