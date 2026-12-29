import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminGate } from '@/components/admin/AdminGate';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useResponsive } from '@/hooks/useResponsive';

type IconName = 'newspaper-variant-multiple-outline' | 'map-marker-multiple-outline' | 'account-group-outline' | 'truck-delivery-outline' | 'bank-transfer' | 'bell-check-outline' | 'chart-line' | 'tune-variant';
const MENU: { label: string; hint: string; icon: IconName; href: Href }[] = [
  { label: 'Berita', hint: 'Tulis, sunting, terbitkan berita', icon: 'newspaper-variant-multiple-outline', href: '/admin/news' },
  { label: 'Lokasi TPS', hint: 'Tambah/ubah titik setor (bisa pakai GPS)', icon: 'map-marker-multiple-outline', href: '/admin/tps' },
  { label: 'Pengguna', hint: 'Tangguhkan atau aktifkan akun', icon: 'account-group-outline', href: '/admin/users' },
  { label: 'Pendapatan', hint: 'Biaya admin dari pesanan selesai, ongkir terpisah', icon: 'chart-line', href: '/admin/revenue' },
  { label: 'Tarif & biaya', hint: 'Tarif ongkir per kg dan persentase biaya admin', icon: 'tune-variant', href: '/admin/fees' },
  { label: 'Cek notifikasi', hint: 'Status push, HP terdaftar, kiriman terakhir & galatnya', icon: 'bell-check-outline', href: '/admin/notifications' },
  { label: 'Penarikan', hint: 'Transfer manual saldo penjual, catat referensi', icon: 'bank-transfer', href: '/admin/withdrawals' },
  { label: 'Kurir', hint: 'Jadikan pengguna kurir LetCycle atau nonaktifkan', icon: 'truck-delivery-outline', href: '/admin/couriers' },
];

/** Panel admin ringkas. Modul lain (produk, pesanan, kategori, laporan, log) tetap di LetCycle Web. */
export default function AdminHomeScreen() {
  const { contentMaxWidth } = useResponsive();
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Panel Admin" fallbackHref="/(tabs)/account" />
      <AdminGate>
        {() => (
          <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]}>
            {MENU.map((item) => (
              <Pressable
                key={item.label}
                accessibilityRole="link"
                accessibilityHint={item.hint}
                onPress={() => router.push(item.href)}
                style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
                <View style={styles.icon}>
                  <MaterialCommunityIcons name={item.icon} size={24} color={Colors.primary} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.label}>{item.label}</Text>
                  <Text style={styles.hint}>{item.hint}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={22} color={Colors.secondaryText} />
              </Pressable>
            ))}
            <Text style={styles.note}>
              Moderasi produk, pesanan & pengembalian, kategori, laporan, dan log aktivitas tersedia di LetCycle Web. Semua aksi
              di sini juga tercatat di log aktivitas admin.
            </Text>
          </ScrollView>
        )}
      </AdminGate>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.md },
  item: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.md, backgroundColor: Colors.surface },
  pressed: { opacity: 0.85 },
  icon: { width: 48, height: 48, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  label: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  hint: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small },
  note: { marginTop: Spacing.md, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
});
