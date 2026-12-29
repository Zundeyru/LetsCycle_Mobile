import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { AddressForm } from '@/components/marketplace/AddressForm';
import { KeyboardAware } from '@/components/common/KeyboardAware';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { AddressService } from '@/lib/supabase/addressService';
import { CartService } from '@/lib/supabase/cartService';
import { OrderService } from '@/lib/supabase/orderService';
import { showMessage } from '@/lib/ui/dialogs';
import { cartItemProblem, shopCount } from '@/shared/cartRules';
import { errorMessage } from '@/shared/errors';
import { formatRupiah } from '@/shared/format';
import { SHIPPING_ZONE_LABEL, ShippingService } from '@/lib/supabase/shippingService';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { kgText } from '@/shared/shipping';
import type { ShippingQuoteDto } from '@/shared/types/marketplace';

/** "Ongkir · Malang → Surabaya · 2 kg × Rp6.000 = Rp12.000" — angka dari shipping_quote (database). */
function ShippingLine({ quote, divisor }: { quote: ShippingQuoteDto; divisor: number | null }) {
  const [open, setOpen] = useState(false);
  const capped = quote.shippingFee < quote.billableWeightKg * quote.ratePerKg;
  return (
    <View style={styles.quote}>
      <View style={styles.line}>
        <Text style={styles.quoteShop} numberOfLines={1}>
          {quote.shopName}
        </Text>
        <Text style={styles.lineValue}>{formatRupiah(quote.shippingFee)}</Text>
      </View>
      <Text style={styles.quoteDetail}>
        Ongkir · {quote.originCity} → {quote.destinationCity} · {quote.billableWeightKg} kg × {formatRupiah(quote.ratePerKg)} ={' '}
        {formatRupiah(quote.shippingFee)}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        hitSlop={8}
        onPress={() => setOpen((value) => !value)}
        style={styles.whyButton}>
        <Text style={styles.whyText}>{open ? 'Tutup penjelasan' : 'Kenapa segini?'}</Text>
      </Pressable>
      {open && (
        <View style={styles.whyBox}>
          <Text style={styles.quoteDetail}>
            Wilayah {SHIPPING_ZONE_LABEL[quote.zone]}: {formatRupiah(quote.ratePerKg)} per kg.
          </Text>
          <Text style={styles.quoteDetail}>
            Berat timbangan {kgText(quote.actualWeightKg)}; berat volume {kgText(quote.volumeWeightKg)}
            {divisor ? ` (panjang × lebar × tinggi kemasan ÷ ${divisor.toLocaleString('id-ID')})` : ''}. Dipakai yang lebih besar,
            dibulatkan ke atas, minimal 1 kg → {quote.billableWeightKg} kg.
          </Text>
          {capped && <Text style={styles.quoteDetail}>Ongkir dibatasi nilai maksimum yang diatur LetCycle.</Text>}
        </View>
      )}
    </View>
  );
}

export default function CheckoutScreen() {
  const { user } = useAuth();
  const { contentMaxWidth } = useResponsive();
  const userKey = user?.id ?? null;
  const cart = useQuery(userKey && `checkout-cart-${userKey}`, CartService.list, 'Gagal memuat keranjang.');
  const addresses = useQuery(userKey && `addresses-${userKey}`, AddressService.list, 'Gagal memuat alamat.');
  const [pickedId, setPickedId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [placing, setPlacing] = useState(false);

  const list = addresses.data ?? [];
  const addressId = pickedId ?? list.find((address) => address.isDefault)?.id ?? list[0]?.id ?? null;
  const items = cart.data ?? [];
  const shops = shopCount(items);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const blocked = items.some((item) => cartItemProblem(item, user?.id));
  const selectedAddress = list.find((address) => address.id === addressId) ?? null;
  const needsCity = !!selectedAddress && !selectedAddress.cityCode;
  // Ongkir dihitung DATABASE (shipping_quote); dimuat ulang saat alamat atau isi keranjang berubah.
  const cartKey = items.map((item) => `${item.productId}x${item.qty}`).join(',');
  const shippingSettings = useQuery('shipping-settings', () => ShippingService.settings(), 'Gagal memuat pengaturan ongkir.');
  const quote = useQuery(
    addressId && items.length > 0 && !needsCity ? `quote-${addressId}-${cartKey}` : null,
    (signal) => ShippingService.quote(addressId ?? 0, signal),
    'Ongkir belum bisa dihitung.',
  );
  const shipping = (quote.data ?? []).reduce((sum, row) => sum + row.shippingFee, 0);
  const quoteReady = quote.status === 'success';
  // Biaya layanan pembeli per toko (buyer_fee_quote, database); ikut masuk total yang dibayar.
  const serviceFee = (quote.data ?? []).reduce((sum, row) => sum + row.buyerFee, 0);
  const serviceFeePercent = quote.data?.find((row) => row.buyerFee > 0)?.buyerFeePercent ?? 0;
  const grandTotal = subtotal + shipping + serviceFee;
  // Kembali dari "Alamat Saya" (melengkapi kota) -> daftar alamat terbaru.
  useReloadOnRefocus(addresses.reload);

  const placeOrder = async () => {
    if (!addressId) return;
    setPlacing(true);
    try {
      const orders = await OrderService.checkout(addressId);
      // replace: layar checkout tidak bisa dibuka lagi dengan tombol kembali (keranjang sudah kosong).
      if (orders.length === 1) {
        // Satu toko -> langsung ke layar QRIS.
        router.replace({ pathname: '/orders/pay/[id]', params: { id: String(orders[0].id) } });
        return;
      }
      // Beberapa toko = beberapa pesanan, masing-masing dibayar dengan QRIS-nya sendiri dari tab "Belum Bayar".
      showMessage(
        'Pesanan dibuat',
        `${orders.length} pesanan (${orders.map((order) => order.code).join(', ')}) menunggu pembayaran dalam 24 jam. Bayar tiap pesanan dengan QRIS dari tab Belum Bayar.`,
      );
      router.replace({ pathname: '/orders', params: { tab: 'unpaid' } });
    } catch (error) {
      showMessage('Checkout gagal', errorMessage(error, 'Coba lagi beberapa saat lagi.'));
      cart.reload(); // Stok mungkin berubah: tampilkan kondisi terbaru.
    } finally {
      setPlacing(false);
    }
  };

  const loading = cart.status === 'loading' || addresses.status === 'loading';
  const failed = cart.status === 'error' ? cart : addresses.status === 'error' ? addresses : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAware>
      <ScreenHeader title="Checkout" fallbackHref="/cart" />
      {loading ? (
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
      ) : failed ? (
        <View style={styles.padded}>
          <StateView status="error" message={failed.error} onRetry={failed.retry} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.padded}>
          <StateView status="empty" message="Keranjang kosong. Tambahkan produk dulu sebelum checkout." onRetry={cart.retry} />
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]} keyboardShouldPersistTaps="handled">
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Alamat pengiriman</Text>
                {list.length > 0 && !showForm && (
                  <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setShowForm(true)}>
                    <Text style={styles.link}>+ Tambah</Text>
                  </Pressable>
                )}
              </View>
              {showForm || list.length === 0 ? (
                <AddressForm
                  showDefaultToggle={list.length > 0}
                  onCancel={list.length > 0 ? () => setShowForm(false) : undefined}
                  onSubmit={async (input) => {
                    const created = await AddressService.create(input, list.length === 0);
                    addresses.reload();
                    setPickedId(created.id);
                    setShowForm(false);
                  }}
                />
              ) : (
                <View style={styles.addressList} accessibilityRole="radiogroup">
                  {list.map((address) => {
                    const selected = address.id === addressId;
                    return (
                      <Pressable
                        key={address.id}
                        accessibilityRole="radio"
                        aria-checked={selected}
                        onPress={() => setPickedId(address.id)}
                        style={[styles.address, selected && styles.addressSelected]}>
                        <MaterialCommunityIcons
                          name={selected ? 'radiobox-marked' : 'radiobox-blank'}
                          size={22}
                          color={selected ? Colors.primary : Colors.secondaryText}
                        />
                        <View style={styles.flex}>
                          <Text style={styles.addressTitle}>
                            {address.label} · {address.recipient}
                            {address.isDefault ? '  (Utama)' : ''}
                          </Text>
                          <Text style={styles.addressText}>{address.phone}</Text>
                          <Text style={styles.addressText}>
                            {address.fullAddress}, {address.city}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Ringkasan ({items.length} produk dari {shops} toko)</Text>
              {items.map((item) => (
                <View key={item.productId} style={styles.line}>
                  <Text style={styles.lineName} numberOfLines={1}>
                    {item.qty} × {item.name}
                  </Text>
                  <Text style={styles.lineValue}>{formatRupiah(item.price * item.qty)}</Text>
                </View>
              ))}
              <View style={styles.divider} />
              {needsCity ? (
                <View style={styles.notice}>
                  <Text style={styles.noticeText}>Alamat ini dibuat sebelum ongkir per kota. Lengkapi kabupaten/kotanya dulu.</Text>
                  <Button variant="secondary" size="md" onPress={() => router.push('/addresses')}>
                    Lengkapi kota
                  </Button>
                </View>
              ) : quote.status === 'loading' ? (
                <ActivityIndicator color={Colors.primary} />
              ) : quote.status === 'error' ? (
                <View style={styles.notice}>
                  <Text accessibilityRole="alert" style={styles.noticeText}>{quote.error}</Text>
                  <Button variant="secondary" size="md" onPress={quote.retry}>
                    Coba lagi
                  </Button>
                </View>
              ) : (
                (quote.data ?? []).map((row) => <ShippingLine key={row.sellerId} quote={row} divisor={shippingSettings.data?.volumetricDivisor ?? null} />)
              )}
              {quoteReady && serviceFee > 0 && (
                <View style={styles.line}>
                  <Text style={styles.lineName}>
                    Biaya layanan LetCycle ({serviceFeePercent.toLocaleString('id-ID')}% dari produk)
                  </Text>
                  <Text style={styles.lineValue}>{formatRupiah(serviceFee)}</Text>
                </View>
              )}
              <View style={styles.line}>
                <Text style={styles.totalLabel}>Total bayar</Text>
                <Text style={styles.totalValue}>{quoteReady ? formatRupiah(grandTotal) : '–'}</Text>
              </View>
              <Text style={styles.note}>
                Ongkir per toko = berat paket (kg, dibulatkan ke atas) × tarif wilayah kota asal → tujuan, dihitung oleh sistem.
                {serviceFee > 0 ? ' Biaya layanan dihitung dari harga produk per toko.' : ''} Pesanan dipisah per toko dan dibayar dengan QRIS, batas waktu bayar 24 jam.
              </Text>
            </View>
          </ScrollView>
          <View style={[styles.footer, { maxWidth: contentMaxWidth }]}>
            {blocked && (
              <Text accessibilityRole="alert" style={styles.error}>
                Ada produk yang tidak tersedia. Kembali ke keranjang untuk menyesuaikan.
              </Text>
            )}
            <Button loading={placing} disabled={!addressId || blocked || showForm || !quoteReady} onPress={() => void placeOrder()}>
              {quoteReady ? `Buat Pesanan · ${formatRupiah(grandTotal)}` : 'Buat Pesanan'}
            </Button>
          </View>
        </>
      )}
      </KeyboardAware>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  flex: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg },
  card: { gap: Spacing.md, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  link: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  addressList: { gap: Spacing.sm },
  address: { flexDirection: 'row', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border },
  addressSelected: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  addressTitle: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  addressText: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
  lineName: { flex: 1, color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.body },
  lineValue: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  divider: { height: 1, backgroundColor: Colors.border },
  totalLabel: { flex: 1, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  totalValue: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.heading },
  quote: { gap: 2 },
  quoteShop: { flex: 1, color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  quoteDetail: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 17 },
  whyButton: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  whyText: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption },
  whyBox: { gap: Spacing.xs, padding: Spacing.sm, borderRadius: Radius.xs, backgroundColor: Colors.primaryLight },
  notice: { gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Colors.primarySoft },
  noticeText: { color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  note: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 18 },
  footer: { width: '100%', alignSelf: 'center', gap: Spacing.sm, padding: Spacing.lg, borderTopWidth: 1, borderTopColor: Colors.border, backgroundColor: Colors.surface },
  error: { color: Colors.danger, fontFamily: FontFamily.medium, fontSize: FontSize.small },
});
