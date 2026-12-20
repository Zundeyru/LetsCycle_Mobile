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
import { SHIPPING_FEE_PER_SHOP } from '@/shared/orderStatus';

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
  const shipping = shops * SHIPPING_FEE_PER_SHOP;
  const blocked = items.some((item) => cartItemProblem(item, user?.id));

  const placeOrder = async () => {
    if (!addressId) return;
    setPlacing(true);
    try {
      const orders = await OrderService.checkout(addressId);
      showMessage(
        'Pesanan dibuat',
        `${orders.length} pesanan (${orders.map((order) => order.code).join(', ')}) menunggu pembayaran dalam 24 jam.`,
      );
      // replace: layar checkout tidak bisa dibuka lagi dengan tombol kembali (keranjang sudah kosong).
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
              <View style={styles.line}>
                <Text style={styles.lineName}>Ongkir flat per toko</Text>
                <Text style={styles.lineValue}>{formatRupiah(shipping)}</Text>
              </View>
              <View style={styles.line}>
                <Text style={styles.totalLabel}>Total bayar</Text>
                <Text style={styles.totalValue}>{formatRupiah(subtotal + shipping)}</Text>
              </View>
              <Text style={styles.note}>
                Pesanan dipisah per toko. Pembayaran disimulasikan (tanpa uang sungguhan), batas waktu bayar 24 jam.
              </Text>
            </View>
          </ScrollView>
          <View style={[styles.footer, { maxWidth: contentMaxWidth }]}>
            {blocked && (
              <Text accessibilityRole="alert" style={styles.error}>
                Ada produk yang tidak tersedia. Kembali ke keranjang untuk menyesuaikan.
              </Text>
            )}
            <Button loading={placing} disabled={!addressId || blocked || showForm} onPress={() => void placeOrder()}>
              Buat Pesanan · {formatRupiah(subtotal + shipping)}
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
  note: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 18 },
  footer: { width: '100%', alignSelf: 'center', gap: Spacing.sm, padding: Spacing.lg, borderTopWidth: 1, borderTopColor: Colors.border, backgroundColor: Colors.surface },
  error: { color: Colors.danger, fontFamily: FontFamily.medium, fontSize: FontSize.small },
});
