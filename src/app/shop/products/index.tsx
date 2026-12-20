import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { ShopGate } from '@/components/shop/ShopGate';
import { LIST_PERFORMANCE, PAGE_SIZE } from '@/constants/listPerformance';
import { IMAGE_PLACEHOLDER } from '@/constants/images';
import { Colors, FontFamily, Radius, Spacing } from '@/constants/theme';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { SellerProductService } from '@/lib/supabase/sellerProductService';
import { formatRupiah } from '@/shared/format';
import type { SellerProductDto } from '@/shared/types/shop';
import type { ProductStatus } from '@/shared/types/supabase';

const STATUS: Record<ProductStatus, { label: string; bg: string; fg: string }> = {
  active: { label: 'Aktif', bg: Colors.primaryLight, fg: Colors.primary },
  draft: { label: 'Draf', bg: '#EEEEEE', fg: '#5E5E5E' },
  out_of_stock: { label: 'Stok habis', bg: '#FCEBDD', fg: '#A3541D' },
  taken_down: { label: 'Diturunkan admin', bg: '#F8E9E6', fg: Colors.danger },
};

const openEditor = (id: number | 'new') => router.push({ pathname: '/shop/products/[id]', params: { id: String(id) } });

function Row({ product }: { product: SellerProductDto }) {
  const status = STATUS[product.status];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${formatRupiah(product.price)}, stok ${product.stock}, ${status.label}. Ubah produk`}
      onPress={() => openEditor(product.id)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.thumb}>
        {product.imageUrl ? (
          <Image cachePolicy="memory-disk" placeholder={IMAGE_PLACEHOLDER} source={product.imageUrl} style={styles.thumbImage} contentFit="cover" recyclingKey={String(product.id)} />
        ) : (
          <MaterialCommunityIcons name="image-off-outline" size={24} color={Colors.secondaryText} />
        )}
      </View>
      <View style={styles.flex}>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>
        <Text style={styles.price}>{formatRupiah(product.price)}</Text>
        <View style={styles.metaRow}>
          <Text style={[styles.badge, { backgroundColor: status.bg, color: status.fg }]}>{status.label}</Text>
          <Text style={styles.meta}>Stok {product.stock}</Text>
        </View>
        {product.status === 'taken_down' && product.takedownReason ? (
          <Text style={styles.takedown}>Alasan: {product.takedownReason}</Text>
        ) : null}
      </View>
      <MaterialCommunityIcons name="pencil-outline" size={20} color={Colors.secondaryText} />
    </Pressable>
  );
}

export default function SellerProductsScreen() {
  const { contentMaxWidth } = useResponsive();
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Produk Saya" fallbackHref="/shop" />
      <ShopGate>
        {(user) => <ProductList userId={user.id} maxWidth={contentMaxWidth} />}
      </ShopGate>
    </SafeAreaView>
  );
}

function ProductList({ userId, maxWidth }: { userId: string; maxWidth: number }) {
  const products = usePagedQuery(
    `seller-products-${userId}`,
    (page, signal) => SellerProductService.page(userId, page, PAGE_SIZE, signal),
    'Gagal memuat produk.',
  );
  const { reload } = products;
  useReloadOnRefocus(reload);

  if (products.status === 'loading') return <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />;
  if (products.status === 'error') {
    return (
      <View style={styles.padded}>
        <StateView status="error" message={products.error} onRetry={products.retry} />
      </View>
    );
  }
  return (
    <View style={[styles.container, { maxWidth }]}>
      <FlatList
        {...LIST_PERFORMANCE}
        data={products.items}
        onEndReached={() => void products.loadMore()}
        ListFooterComponent={products.loadingMore ? <ActivityIndicator color={Colors.primary} /> : undefined}
        refreshControl={<RefreshControl refreshing={products.refreshing} tintColor={Colors.primary} onRefresh={products.refresh} />}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => <Row product={item} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <MaterialCommunityIcons name="package-variant" size={44} color={Colors.primary} />
            <Text style={styles.emptyText}>Belum ada produk. Tambahkan produk pertamamu.</Text>
          </View>
        }
      />
      <View style={styles.footer}>
        <Button onPress={() => openEditor('new')}>+ Tambah Produk</Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1, width: '100%', alignSelf: 'center' },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  flex: { flex: 1, gap: 3 },
  list: { gap: Spacing.md, padding: Spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.md, backgroundColor: Colors.surface },
  pressed: { opacity: 0.85 },
  thumb: { width: 72, height: 72, borderRadius: Radius.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  thumbImage: { width: '100%', height: '100%' },
  name: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: 14 },
  price: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: 14 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  badge: { paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.pill, overflow: 'hidden', fontFamily: FontFamily.semiBold, fontSize: 11 },
  meta: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: 12 },
  takedown: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: 12 },
  empty: { alignItems: 'center', gap: Spacing.md, padding: Spacing.xl },
  emptyText: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: 14, textAlign: 'center' },
  footer: { padding: Spacing.lg, borderTopWidth: 1, borderTopColor: Colors.border, backgroundColor: Colors.surface },
});
