import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View, type DimensionValue } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { ErrorState } from '@/components/common/ErrorState';
import { ShopGate } from '@/components/shop/ShopGate';
import { StatusChip } from '@/components/common/StatusChip';
import { EmptyState } from '@/components/common/EmptyState';
import { LIST_PERFORMANCE, PAGE_SIZE } from '@/constants/listPerformance';
import { IMAGE_PLACEHOLDER } from '@/constants/images';
import { Colors, FontFamily, FontSize, Radius, Spacing, type ToneName } from '@/constants/theme';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { SellerProductService } from '@/lib/supabase/sellerProductService';
import { formatRupiah } from '@/shared/format';
import type { SellerProductDto } from '@/shared/types/shop';
import type { ProductStatus } from '@/shared/types/supabase';

const STATUS: Record<ProductStatus, { label: string; tone: ToneName }> = {
  active: { label: 'Aktif', tone: 'success' },
  draft: { label: 'Draf', tone: 'draft' },
  out_of_stock: { label: 'Stok habis', tone: 'warning' },
  taken_down: { label: 'Diturunkan admin', tone: 'danger' },
};

const openEditor = (id: number | 'new') => router.push({ pathname: '/shop/products/[id]', params: { id: String(id) } });

/** Kartu grid produk (Week 14: 2 kolom di HP, 3 di tablet, sama dengan Marketplace). */
function Card({ product, width }: { product: SellerProductDto; width: DimensionValue }) {
  const status = STATUS[product.status];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${formatRupiah(product.price)}, stok ${product.stock}, ${status.label}. Ubah produk`}
      onPress={() => openEditor(product.id)}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.pressed]}>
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
        <StatusChip label={status.label} tone={status.tone} />
        <Text style={styles.meta}>Stok {product.stock}</Text>
        {product.status === 'taken_down' && product.takedownReason ? (
          <Text style={styles.takedown}>Alasan: {product.takedownReason}</Text>
        ) : null}
      </View>
      <View style={styles.editBadge}>
        <MaterialCommunityIcons name="pencil-outline" size={18} color={Colors.primaryDark} />
      </View>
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
  const { gridColumns, gridItemWidth } = useResponsive();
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
        <ErrorState message={products.error} onRetry={products.retry} />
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
        key={`grid-${gridColumns}`}
        numColumns={gridColumns}
        columnWrapperStyle={styles.gridRow}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => <Card product={item} width={gridItemWidth(gridColumns)} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState
            icon="package-variant"
            title="Belum ada produk"
            message="Tambahkan produk daur ulang pertamamu agar tampil di Marketplace."
            action={{ label: 'Tambah Produk', onPress: () => openEditor('new') }}
          />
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
  flex: { gap: Spacing.xs, paddingHorizontal: Spacing.xs, paddingBottom: Spacing.xs },
  list: { gap: Spacing.md, padding: Spacing.lg },
  gridRow: { gap: Spacing.md },
  card: { gap: Spacing.xs, padding: Spacing.sm, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  editBadge: { position: 'absolute', top: Spacing.md, right: Spacing.md, width: 32, height: 32, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.surface },
  pressed: { opacity: 0.85 },
  thumb: { width: '100%', aspectRatio: 1, marginBottom: Spacing.xs, borderRadius: Radius.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  thumbImage: { width: '100%', height: '100%' },
  name: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  price: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  meta: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  takedown: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  footer: { padding: Spacing.lg, borderTopWidth: 1, borderTopColor: Colors.border, backgroundColor: Colors.surface },
});
