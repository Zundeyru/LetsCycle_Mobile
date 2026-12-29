import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';

interface DepositHistoryStateProps {
  status: 'loading' | 'error' | string;
  error: string | null;
  onRetry(): void;
}

/**
 * Isi daftar riwayat saat kosong: memuat, gagal, atau belum ada setoran. Tampil DI DALAM daftar, jadi form di header
 * tidak dipasang ulang saat data datang (kolom berat tidak kehilangan fokus & keyboard tidak menutup).
 */
export function DepositHistoryState({ status, error, onRetry }: DepositHistoryStateProps) {
  if (status === 'loading') {
    return (
      <View style={styles.stateBox}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.stateTitle}>Memuat riwayat setoran...</Text>
      </View>
    );
  }
  if (status === 'error') {
    return (
      <View style={styles.stateBox}>
        <MaterialCommunityIcons name="alert-circle-outline" size={34} color={Colors.danger} />
        <Text style={styles.stateTitle}>Gagal memuat setoran</Text>
        <Text accessibilityRole="alert" style={styles.stateMessage}>{error}</Text>
        <Button onPress={onRetry} style={styles.retryButton}>
          Coba Lagi
        </Button>
      </View>
    );
  }
  return (
    <View style={styles.stateBox}>
      <MaterialCommunityIcons name="recycle" size={34} color={Colors.primary} />
      <Text style={styles.stateTitle}>Belum ada setoran</Text>
      <Text style={styles.stateMessage}>Catat setoran pertamamu lewat form.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stateBox: {
    minHeight: 200,
    marginTop: Spacing.sm,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
  },
  stateTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title, textAlign: 'center' },
  stateMessage: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19, textAlign: 'center' },
  retryButton: { minWidth: 160 },
});
