import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminGate } from '@/components/admin/AdminGate';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone } from '@/constants/theme';
import { useQuery } from '@/hooks/useQuery';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { AdminRevenueService, type RevenuePeriod } from '@/lib/supabase/adminService';
import { formatRupiah } from '@/shared/format';

const PERIOD_LABEL: Record<RevenuePeriod, string> = {
  today: 'Hari ini',
  '7_days': '7 hari terakhir',
  month: 'Bulan ini',
  all: 'Semua',
};

/**
 * Pendapatan LetCycle = biaya admin dari pesanan SELESAI di lingkungan pembayaran yang aktif (RPC admin_revenue).
 * Ongkir ditampilkan terpisah karena itu untuk biaya pengiriman, bukan keuntungan.
 */
export default function AdminRevenueScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Pendapatan" fallbackHref="/admin" />
      <AdminGate>{() => <Revenue />}</AdminGate>
    </SafeAreaView>
  );
}

function Revenue() {
  const { contentMaxWidth } = useResponsive();
  const revenue = useQuery('admin-revenue', (signal) => AdminRevenueService.revenue(signal), 'Pendapatan belum bisa dimuat.');
  useReloadOnRefocus(revenue.reload);

  if (revenue.status === 'loading' && !revenue.data) return <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />;
  if (revenue.status === 'error' || !revenue.data) {
    return (
      <View style={styles.padded}>
        <StateView status="error" message={revenue.error ?? 'Pendapatan belum bisa dimuat.'} onRetry={revenue.retry} />
      </View>
    );
  }
  const rows = revenue.data;
  const sandbox = rows[0]?.environment === 'sandbox';

  return (
    <ScrollView
      contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]}
      refreshControl={<RefreshControl refreshing={revenue.status === 'loading'} onRefresh={revenue.reload} colors={[Colors.primary]} />}>
      {sandbox && (
        <View style={styles.ribbon} accessibilityRole="alert">
          <Text style={styles.ribbonText}>MODE UJI — angka dari pembayaran sandbox, bukan uang sungguhan</Text>
        </View>
      )}
      {rows.map((row) => (
        <View key={row.period} style={styles.card}>
          <Text style={styles.cardTitle}>{PERIOD_LABEL[row.period]}</Text>
          <Text style={styles.big}>{formatRupiah(row.adminFee)}</Text>
          <Text style={styles.text}>Pendapatan dari {row.completedOrders} pesanan selesai</Text>
          <View style={styles.divider} />
          <View style={styles.rowBetween}>
            <Text style={styles.text}>Biaya admin (dari penjual)</Text>
            <Text style={styles.text}>{formatRupiah(row.sellerFee)}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.text}>Biaya layanan (dari pembeli)</Text>
            <Text style={styles.text}>{formatRupiah(row.buyerFee)}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.text}>Ongkir terkumpul</Text>
            <Text style={styles.text}>{formatRupiah(row.shippingCollected)}</Text>
          </View>
          <Text style={styles.caption}>Untuk biaya pengiriman, bukan keuntungan.</Text>
        </View>
      ))}
      <Text style={styles.caption}>
        Hanya pesanan yang sudah diterima pembeli. Pesanan batal atau dikembalikan tidak menghasilkan biaya admin maupun biaya layanan.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.md },
  ribbon: { padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Tone.warning.bg },
  ribbonText: { color: Tone.warning.fg, fontFamily: FontFamily.semiBold, fontSize: FontSize.small, textAlign: 'center' },
  card: { gap: Spacing.xs, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  cardTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  big: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.display },
  text: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  caption: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 17 },
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: Spacing.xs },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.md },
});
