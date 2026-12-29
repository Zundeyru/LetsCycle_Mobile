import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminGate } from '@/components/admin/AdminGate';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { KeyboardAware } from '@/components/common/KeyboardAware';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { AdminRevenueService } from '@/lib/supabase/adminService';
import { ShippingService, type ShippingSettings } from '@/lib/supabase/shippingService';
import { confirmAction, showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';
import { formatRupiah } from '@/shared/format';

/** Admin → Tarif & biaya: tarif ongkir per kg per wilayah dan persentase biaya admin (RPC admin_update_fees, tercatat di log). */
export default function AdminFeesScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAware>
        <ScreenHeader title="Tarif & biaya" fallbackHref="/admin" />
        <AdminGate>{() => <Fees />}</AdminGate>
      </KeyboardAware>
    </SafeAreaView>
  );
}

function Fees() {
  const settings = useQuery('admin-fee-settings', () => {
    ShippingService.clearSettingsCache();
    return ShippingService.settings();
  }, 'Pengaturan belum bisa dimuat.');
  if (settings.status === 'loading' && !settings.data) return <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />;
  if (settings.status === 'error' || !settings.data) {
    return (
      <View style={styles.padded}>
        <StateView status="error" message={settings.error ?? 'Pengaturan belum bisa dimuat.'} onRetry={settings.retry} />
      </View>
    );
  }
  return <FeeForm key={JSON.stringify(settings.data)} initial={settings.data} onSaved={settings.reload} />;
}

const digits = (text: string) => text.replace(/[^\d]/g, '');

function FeeForm({ initial, onSaved }: { initial: ShippingSettings; onSaved(): void }) {
  const { contentMaxWidth } = useResponsive();
  const [sameCity, setSameCity] = useState(String(initial.rateSameCity));
  const [sameProvince, setSameProvince] = useState(String(initial.rateSameProvince));
  const [otherProvince, setOtherProvince] = useState(String(initial.rateOtherProvince));
  const [percent, setPercent] = useState(String(initial.adminFeePercent).replace('.', ','));
  const [buyerPercent, setBuyerPercent] = useState(String(initial.buyerFeePercent).replace('.', ','));
  const [saving, setSaving] = useState(false);

  const pct = Number(percent.replace(',', '.'));
  const buyerPct = Number(buyerPercent.replace(',', '.'));
  const okPercent = (value: number) => Number.isFinite(value) && value >= 0 && value <= 30;
  const valid =
    [sameCity, sameProvince, otherProvince].every((v) => Number(v) >= 500 && Number(v) <= 1_000_000) && okPercent(pct) && okPercent(buyerPct);
  // Contoh: produk Rp50.000, 2 kg sesama provinsi (sama dengan rumus database, hanya untuk ilustrasi).
  const exampleShipping = 2 * Number(sameProvince || 0);
  const exampleFee = Math.round((50000 * (Number.isFinite(pct) ? pct : 0)) / 100);
  const exampleBuyerFee = Math.round((50000 * (Number.isFinite(buyerPct) ? buyerPct : 0)) / 100);

  const save = async () => {
    const ok = await confirmAction(
      'Simpan tarif & biaya',
      `Tarif per kg: sesama kota ${formatRupiah(Number(sameCity))}, sesama provinsi ${formatRupiah(Number(sameProvince))}, beda provinsi ${formatRupiah(Number(otherProvince))}. Biaya admin penjual ${pct.toLocaleString('id-ID')}%, biaya layanan pembeli ${buyerPct.toLocaleString('id-ID')}%. Berlaku untuk pesanan BARU; pesanan yang sudah ada tidak berubah.`,
      'Simpan',
    );
    if (!ok) return;
    setSaving(true);
    try {
      await AdminRevenueService.updateFees({
        rateSameCity: Number(sameCity),
        rateSameProvince: Number(sameProvince),
        rateOtherProvince: Number(otherProvince),
        adminFeePercent: pct,
        buyerFeePercent: buyerPct,
      });
      ShippingService.clearSettingsCache();
      showMessage('Tersimpan', 'Tarif & biaya baru berlaku untuk pesanan berikutnya. Perubahan tercatat di log admin.');
      onSaved();
    } catch (error) {
      showMessage('Gagal', errorMessage(error, 'Tarif & biaya belum bisa disimpan.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Tarif ongkir per kg</Text>
        <Input label="Sesama kota/kabupaten (Rp/kg)" value={sameCity} onChangeText={(t) => setSameCity(digits(t))} keyboardType="number-pad" maxLength={7} />
        <Input label="Sesama provinsi (Rp/kg)" value={sameProvince} onChangeText={(t) => setSameProvince(digits(t))} keyboardType="number-pad" maxLength={7} />
        <Input label="Beda provinsi (Rp/kg)" value={otherProvince} onChangeText={(t) => setOtherProvince(digits(t))} keyboardType="number-pad" maxLength={7} />
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Biaya admin LetCycle</Text>
        <Input label="Dari penjual: % harga produk (0–30%)" value={percent} onChangeText={(t) => setPercent(t.replace(/[^\d,]/g, ''))} keyboardType="decimal-pad" maxLength={5} />
        <Text style={styles.text}>Dipotong dari bagian penjual.</Text>
        <Input label="Dari pembeli: % harga produk (0–30%)" value={buyerPercent} onChangeText={(t) => setBuyerPercent(t.replace(/[^\d,]/g, ''))} keyboardType="decimal-pad" maxLength={5} />
        <Text style={styles.text}>Ditambahkan ke tagihan pembeli sebagai biaya layanan. Ongkir tidak kena biaya apa pun.</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Contoh perhitungan</Text>
        <Text style={styles.text}>Produk {formatRupiah(50000)}, berat 2 kg, sesama provinsi:</Text>
        <Row label="Ongkir (2 kg × tarif)" value={formatRupiah(exampleShipping)} />
        <Row label={`Biaya layanan pembeli (${Number.isFinite(buyerPct) ? buyerPct.toLocaleString('id-ID') : '-'}%)`} value={formatRupiah(exampleBuyerFee)} />
        <Row label="Pembeli bayar" value={formatRupiah(50000 + exampleShipping + exampleBuyerFee)} strong />
        <Row label={`Biaya admin penjual (${Number.isFinite(pct) ? pct.toLocaleString('id-ID') : '-'}%)`} value={formatRupiah(exampleFee)} />
        <Row label="Penjual terima" value={formatRupiah(50000 - exampleFee)} strong />
        <Row label="Pendapatan LetCycle" value={formatRupiah(exampleFee + exampleBuyerFee)} />
        <Text style={styles.caption}>Angka sebenarnya dihitung database saat checkout.</Text>
      </View>
      {!valid && <Text style={styles.error}>Tarif harus Rp500–Rp1.000.000 per kg, dan kedua biaya admin 0–30%.</Text>}
      <Button loading={saving} disabled={!valid || saving} onPress={() => void save()}>
        Simpan
      </Button>
    </ScrollView>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.rowBetween}>
      <Text style={strong ? styles.textStrong : styles.text}>{label}</Text>
      <Text style={strong ? styles.textStrong : styles.text}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.section },
  card: { gap: Spacing.sm, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  cardTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  text: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  textStrong: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  caption: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 17 },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.md },
});
