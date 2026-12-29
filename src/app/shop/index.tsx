import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/common/ScreenHeader';
import { ShopForm } from '@/components/shop/ShopForm';
import { KeyboardAware } from '@/components/common/KeyboardAware';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useQuery } from '@/hooks/useQuery';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { OrderService } from '@/lib/supabase/orderService';
import { SellerProductService } from '@/lib/supabase/sellerProductService';
import { ShopService } from '@/lib/supabase/shopService';
import { formatRupiah } from '@/shared/format';

type IconName = 'package-variant-closed' | 'clipboard-text-clock-outline' | 'wallet-outline' | 'store-cog-outline';
const MENU: { label: string; hint: string; icon: IconName; href: Href }[] = [
  { label: 'Produk Saya', hint: 'Tambah, ubah, hapus produk', icon: 'package-variant-closed', href: '/shop/products' },
  { label: 'Pesanan Masuk', hint: 'Proses pesanan & input resi', icon: 'clipboard-text-clock-outline', href: '/shop/orders' },
  { label: 'Saldo & Penarikan', hint: 'Hasil penjualan (bukan top up)', icon: 'wallet-outline', href: '/shop/balance' },
  { label: 'Pengaturan Toko', hint: 'Nama, kota, deskripsi, tutup toko', icon: 'store-cog-outline', href: '/shop/settings' },
];

/** Ringkasan toko: saldo, pesanan perlu diproses, jumlah produk aktif. */
async function loadSummary(userId: string) {
  const [balance, toProcess, activeProducts] = await Promise.all([
    ShopService.balance(),
    OrderService.countAsSeller(userId, ['paid']),
    SellerProductService.countActive(userId),
  ]);
  return { balance, toProcess, activeProducts };
}

/**
 * Toko Saya. Tidak ada tombol "jadi penjual": akun yang belum punya toko melihat form buka toko,
 * akun yang sudah membuka toko langsung mengelolanya di sini (model seperti Shopee).
 */
export default function MyShopScreen() {
  const { user, refreshUser } = useAuth();
  const { contentMaxWidth } = useResponsive();
  const active = !!user?.shopActive;
  const summary = useQuery(active && user ? `shop-summary-${user.id}` : null, () => loadSummary(user?.id ?? ''), 'Gagal memuat ringkasan toko.');
  const { reload } = summary;
  useReloadOnRefocus(reload);

  if (!user) return null; // Route guard di _layout mengarahkan tamu ke login.

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAware>
      <ScreenHeader title="Toko Saya" fallbackHref="/(tabs)/account" />
      <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]} keyboardShouldPersistTaps="handled">
        {!active ? (
          <View style={styles.card}>
            <MaterialCommunityIcons name="storefront-outline" size={40} color={Colors.primary} />
            <Text style={styles.title}>{user.shopName ? 'Tokomu sedang ditutup' : 'Mulai berjualan di LetCycle'}</Text>
            <Text style={styles.text}>
              {user.shopName
                ? 'Buka lagi tokomu agar produk bisa diubah dan saldo bisa ditarik.'
                : 'Akunmu tetap sama untuk belanja. Isi data toko di bawah untuk mulai menjual produk daur ulang.'}
            </Text>
            <ShopForm
              userId={user.id}
              initial={{ shopName: user.shopName ?? '', shopCity: user.shopCity ?? '', shopDescription: user.shopDescription ?? '' }}
              submitLabel={user.shopName ? 'Buka Toko Lagi' : 'Buka Toko'}
              onSubmit={async (input) => {
                await ShopService.save(user.id, input, true);
                await refreshUser();
              }}
            />
          </View>
        ) : (
          <>
            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <MaterialCommunityIcons name="storefront" size={28} color={Colors.surface} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.heroName}>{user.shopName}</Text>
                <Text style={styles.heroCity}>
                  {user.shopCity} · Pemilik: {user.name}
                </Text>
              </View>
            </View>

            <View style={styles.stats}>
              <Stat label="Saldo tersedia" value={summary.data ? formatRupiah(summary.data.balance.available) : '…'} />
              <Stat label="Perlu diproses" value={summary.data ? String(summary.data.toProcess) : '…'} highlight={!!summary.data?.toProcess} />
              <Stat label="Produk aktif" value={summary.data ? String(summary.data.activeProducts) : '…'} />
            </View>
            {summary.status === 'error' ? <Text style={styles.error}>{summary.error}</Text> : null}

            <View style={styles.menu}>
              {MENU.map((item) => (
                <Pressable
                  key={item.label}
                  accessibilityRole="link"
                  accessibilityHint={item.hint}
                  onPress={() => router.push(item.href)}
                  style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}>
                  <View style={styles.menuIcon}>
                    <MaterialCommunityIcons name={item.icon} size={22} color={Colors.primary} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.menuLabel}>{item.label}</Text>
                    <Text style={styles.menuHint}>{item.hint}</Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={22} color={Colors.secondaryText} />
                </Pressable>
              ))}
            </View>
          </>
        )}
      </ScrollView>
      </KeyboardAware>
    </SafeAreaView>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={[styles.stat, highlight && styles.statHighlight]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={[styles.statValue, highlight && styles.statValueHighlight]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg },
  card: { gap: Spacing.md, padding: Spacing.xl, borderRadius: Radius.md, backgroundColor: Colors.surface },
  title: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.heading },
  text: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 21 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.forest },
  heroIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary },
  heroName: { color: Colors.surface, fontFamily: FontFamily.semiBold, fontSize: FontSize.heading },
  heroCity: { color: Colors.onDarkMuted, fontFamily: FontFamily.body, fontSize: FontSize.small },
  stats: { flexDirection: 'row', gap: Spacing.sm },
  stat: { flex: 1, gap: 2, padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Colors.surface },
  statHighlight: { backgroundColor: Tone.warning.bg },
  statValue: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  statValueHighlight: { color: Tone.warning.fg },
  statLabel: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
  menu: { gap: Spacing.sm },
  menuItem: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.md, backgroundColor: Colors.surface },
  pressed: { opacity: 0.8 },
  menuIcon: { width: 44, height: 44, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  menuLabel: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  menuHint: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
});
