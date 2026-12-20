import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';

interface PushPermissionSheetProps {
  visible: boolean;
  busy: boolean;
  onAllow(): void;
  onLater(): void;
}

const BENEFITS: { icon: 'package-variant-closed' | 'scale-balance' | 'newspaper-variant-outline'; text: string }[] = [
  { icon: 'package-variant-closed', text: 'Status pesanan: dibayar, dikemas, dikirim, dan pesanan baru di tokomu.' },
  { icon: 'scale-balance', text: 'Setoran sampah yang sudah selesai beserta estimasi uangnya.' },
  { icon: 'newspaper-variant-outline', text: 'Berita lingkungan terbaru dari LetCycle.' },
];

/** Penjelasan manfaat SEBELUM dialog izin sistem (Task 01 Week 11). */
export function PushPermissionSheet({ visible, busy, onAllow, onLater }: PushPermissionSheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onLater}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
          <View style={styles.icon}>
            <MaterialCommunityIcons name="bell-ring-outline" size={30} color={Colors.primary} />
          </View>
          <Text accessibilityRole="header" style={styles.title}>Aktifkan notifikasi?</Text>
          {BENEFITS.map((benefit) => (
            <View key={benefit.icon} style={styles.row}>
              <MaterialCommunityIcons name={benefit.icon} size={20} color={Colors.primary} />
              <Text style={styles.text}>{benefit.text}</Text>
            </View>
          ))}
          <Text style={styles.hint}>Kategori bisa diatur kapan saja di Akun → Pengaturan.</Text>
          <Button loading={busy} onPress={onAllow}>
            Izinkan Notifikasi
          </Button>
          <Button variant="light" disabled={busy} onPress={onLater}>
            Nanti saja
          </Button>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { gap: Spacing.md, padding: Spacing.xl, borderTopLeftRadius: Radius.lg, borderTopRightRadius: Radius.lg, backgroundColor: Colors.surface },
  icon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  title: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.heading },
  row: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  text: { flex: 1, color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 20 },
  hint: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
});
