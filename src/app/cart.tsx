import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { QtyStepper } from '@/components/marketplace/QtyStepper';
import { IMAGE_PLACEHOLDER } from '@/constants/images';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useQuery } from '@/hooks/useQuery';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { CartService } from '@/lib/supabase/cartService';
import { confirmAction, showMessage } from '@/lib/ui/dialogs';
import { cartItemProblem } from '@/shared/cartRules';
import { errorMessage } from '@/shared/errors';
import { formatRupiah } from '@/shared/format';
import { SHIPPING_FEE_PER_SHOP } from '@/shared/orderStatus';
import type { CartItemDto } from '@/shared/types/marketplace';
import { MarketplaceLimits } from '@/shared/validators/marketplaceValidator';
import { useAppStore } from '@/store/appStore';

/** Kelompokkan item per toko (checkout membuat satu pesanan per toko). */
function groupByShop(items: CartItemDto[]) {
  const groups = new Map<string, { shopName: string; items: CartItemDto[] }>();
  for (const item of items) {
    const key = item.shop.sellerId || 'unavailable';
    const group = groups.get(key) ?? { shopName: item.shop.shopName, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.entries()].map(([key, group]) => ({ key, ...group }));
}

export default function CartScreen() {
  const { user } = useAuth();
  const { contentMaxWidth } = useResponsive();
  const cart = useQuery(user ? `cart-${user.id}` : null, CartService.list, 'Gagal memuat keranjang.');
  const [busyId, setBusyId] = useState<number | null>(null);
  const { reload } = cart;

  // Kembali dari detail produk/checkout: muat ulang diam-diam agar stok & isi keranjang terbaru.
  useReloadOnRefocus(reload);
  useRefreshOnForeground(reload);

  // Badge keranjang (store global) selalu sama dengan isi keranjang yang tampil.
  const setCartCount = useAppStore((state) => state.setCartCount);
  const loadedCount = cart.data?.length;
  useEffect(() => {
    if (loadedCount !== undefined) setCartCount(loadedCount);
  }, [loadedCount, setCartCount]);

  const items = cart.data ?? [];
  const groups = groupByShop(items);
  const problems = items.filter((item) => cartItemProblem(item, user?.id));
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const shipping = groups.length * SHIPPING_FEE_PER_SHOP;

  const changeQty = async (item: CartItemDto, qty: number) => {
    const previous = cart.data;
    cart.setData((current) => current?.map((row) => (row.productId === item.productId ? { ...row, qty } : row)) ?? null);
    setBusyId(item.productId);
    try {
      await CartService.setQty(item.productId, qty);
    } catch (error) {
      cart.setData(previous);
      showMessage('Gagal mengubah jumlah', errorMessage(error, 'Coba lagi.'));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (item: CartItemDto) => {
    if (!(await confirmAction('Hapus produk', `Hapus "${item.name}" dari keranjang?`, 'Hapus', true))) return;
    setBusyId(item.productId);
    try {
      await CartService.remove(item.productId);
      cart.setData((current) => current?.filter((row) => row.productId !== item.productId) ?? null);
    } catch (error) {
      showMessage('Gagal menghapus', errorMessage(error, 'Coba lagi.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Keranjang" fallbackHref="/(tabs)/marketplace" />
      {cart.status === 'loading' || cart.status === 'idle' ? (
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
      ) : cart.status === 'error' ? (
        <View style={styles.padded}>
          <StateView status="error" message={cart.error} onRetry={cart.retry} />
        </View>
      ) : items.length === 0 ? (
        <View style={[styles.padded, styles.empty]}>
          <MaterialCommunityIcons name="cart-outline" size={48} color={Colors.primary} />
          <Text style={styles.emptyTitle}>Keranjang masih kosong</Text>
          <Button onPress={() => router.navigate('/(tabs)/marketplace')}>Mulai Belanja</Button>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]}>
            {groups.map((group) => (
              <View key={group.key} style={styles.group}>
                <View style={styles.shopRow}>
                  <MaterialCommunityIcons name="storefront-outline" size={18} color={Colors.primary} />
                  <Text style={styles.shopName}>{group.shopName}</Text>
                </View>
                {group.items.map((item) => {
                  const problem = cartItemProblem(item, user?.id);
                  return (
                    <View key={item.productId} style={styles.item}>
                      <Pressable
                        accessibilityRole="link"
                        accessibilityLabel={`Lihat ${item.name}`}
                        disabled={!item.shop.sellerId}
                        onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(item.productId) } })}
                        style={styles.thumb}>
                        {item.imageUrl ? <Image cachePolicy="memory-disk" placeholder={IMAGE_PLACEHOLDER} source={item.imageUrl} style={styles.thumbImage} contentFit="cover" /> : null}
                      </Pressable>
                      <View style={styles.itemBody}>
                        <Text style={styles.itemName} numberOfLines={2}>
                          {item.name}
                        </Text>
                        <Text style={styles.itemPrice}>{formatRupiah(item.price)}</Text>
                        {problem ? <Text style={styles.problem}>{problem}</Text> : null}
                        <View style={styles.itemActions}>
                          <QtyStepper
                            value={item.qty}
                            max={Math.max(1, Math.min(item.stock, MarketplaceLimits.qtyMax))}
                            disabled={busyId === item.productId || !item.shop.sellerId}
                            onChange={(qty) => void changeQty(item, qty)}
                            label={item.name}
                          />
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Hapus ${item.name} dari keranjang`}
                            disabled={busyId === item.productId}
                            onPress={() => void remove(item)}
                            style={styles.removeButton}>
                            <MaterialCommunityIcons name="trash-can-outline" size={22} color={Colors.danger} />
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            ))}
          </ScrollView>

          <View style={[styles.summary, { maxWidth: contentMaxWidth }]}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <Text style={styles.summaryValue}>{formatRupiah(subtotal)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Ongkir ({groups.length} toko × {formatRupiah(SHIPPING_FEE_PER_SHOP)})</Text>
              <Text style={styles.summaryValue}>{formatRupiah(shipping)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>{formatRupiah(subtotal + shipping)}</Text>
            </View>
            {problems.length > 0 && (
              <Text accessibilityRole="alert" style={styles.problem}>
                Hapus atau sesuaikan produk yang bertanda merah sebelum checkout.
              </Text>
            )}
            <Button disabled={problems.length > 0 || busyId !== null} onPress={() => router.push('/checkout')}>
              Checkout
            </Button>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  empty: { alignItems: 'center', gap: Spacing.lg, marginTop: Spacing.section },
  emptyTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg },
  group: { gap: Spacing.md, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  shopName: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  item: { flexDirection: 'row', gap: Spacing.md },
  thumb: { width: 76, height: 76, borderRadius: Radius.sm, overflow: 'hidden', backgroundColor: Colors.primaryLight },
  thumbImage: { width: '100%', height: '100%' },
  itemBody: { flex: 1, gap: Spacing.xs },
  itemName: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  itemPrice: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  problem: { color: Colors.danger, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  itemActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Spacing.xs },
  removeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  summary: {
    width: '100%',
    alignSelf: 'center',
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
  summaryLabel: { flex: 1, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small },
  summaryValue: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  totalLabel: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  totalValue: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.heading },
});
