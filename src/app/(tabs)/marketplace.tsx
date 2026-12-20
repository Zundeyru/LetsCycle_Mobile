import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StateView } from '@/components/common/StateView';
import { ProductCard } from '@/components/marketplace/ProductCard';
import { IconButton } from '@/components/common/IconButton';
import { LIST_PERFORMANCE } from '@/constants/listPerformance';
import { Colors, FontFamily, FontSize, Radius, Spacing, MAX_FONT_SCALE } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCartCount } from '@/hooks/useCartCount';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useProducts } from '@/hooks/useProducts';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { ProductService } from '@/lib/supabase/productService';
import { requireLogin } from '@/lib/navigation/returnTo';
import { useAppStore } from '@/store/appStore';

const H_PADDING = Spacing.xl;
const ListGap = () => <View style={{ height: Spacing.md }} />;
const GAP = Spacing.md;

export default function MarketplaceScreen() {
  const { user } = useAuth();
  // Filter terakhir dipulihkan dari AsyncStorage (Week 12) dan disimpan lagi setiap berubah.
  const savedFilter = useAppStore((state) => state.marketplaceFilter);
  const setMarketplaceFilter = useAppStore((state) => state.setMarketplaceFilter);
  const layout = useAppStore((state) => state.preferences.marketplaceLayout);
  const [searchText, setSearchText] = useState(savedFilter.search);
  const search = useDebouncedValue(searchText.trim());
  const [categoryId, setCategoryId] = useState<number | null>(savedFilter.categoryId);
  useEffect(() => {
    setMarketplaceFilter({ search, categoryId });
  }, [search, categoryId, setMarketplaceFilter]);
  const products = useProducts(search, categoryId);
  const categories = useQuery('product-categories', ProductService.categories, 'Gagal memuat kategori.');
  const cartCount = useCartCount();
  const { contentMaxWidth, bottomInset, columns } = useResponsive();
  const numColumns = layout === 'list' ? 1 : columns(2, 3, 4);
  const [listWidth, setListWidth] = useState(0);
  const itemWidth = listWidth ? (listWidth - H_PADDING * 2 - GAP * (numColumns - 1)) / numColumns : 0;

  const openProduct = useCallback((id: number) => router.push({ pathname: '/product/[id]', params: { id: String(id) } }), []);
  const openCart = () => (user ? router.push('/cart') : requireLogin('/cart'));
  const openWishlist = () => (user ? router.push('/wishlist') : requireLogin('/wishlist'));

  const header = (
    <View>
      <View style={styles.titleRow}>
        <View style={styles.titleCopy}>
          <Text style={styles.eyebrow}>PILIHAN YANG LEBIH BAIK</Text>
          <Text accessibilityRole="header" style={styles.title}>Marketplace</Text>
        </View>
        <IconButton icon="heart-outline" accessibilityLabel="Wishlist" onPress={openWishlist} color={Colors.forest} style={styles.iconButton} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={cartCount ? `Keranjang, ${cartCount} produk` : 'Keranjang'}
          onPress={openCart}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <MaterialCommunityIcons name="cart-outline" size={24} color={Colors.forest} />
          {cartCount > 0 && <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={styles.badge}>{cartCount > 99 ? '99+' : cartCount}</Text>}
        </Pressable>
      </View>
      <Text style={styles.subtitle}>Produk daur ulang dari toko-toko LetCycle. Satu akun untuk belanja dan berjualan.</Text>

      <View style={styles.search}>
        <MaterialCommunityIcons name="magnify" size={22} color={Colors.secondaryText} />
        <TextInput
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Cari produk ramah lingkungan"
          placeholderTextColor={Colors.secondaryText}
          accessibilityLabel="Cari produk"
          returnKeyType="search"
          autoCorrect={false}
          style={styles.searchInput}
        />
        {searchText ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Hapus pencarian" hitSlop={10} onPress={() => setSearchText('')}>
            <MaterialCommunityIcons name="close-circle" size={20} color={Colors.secondaryText} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        accessibilityRole="radiogroup"
        accessibilityLabel="Kategori produk">
        {[{ id: null, name: 'Semua' }, ...(categories.data ?? [])].map((category) => {
          const selected = category.id === categoryId;
          return (
            <Pressable
              key={category.id ?? 'all'}
              accessibilityRole="radio"
              aria-checked={selected}
              onPress={() => setCategoryId(category.id)}
              style={[styles.chip, selected && styles.chipSelected]}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.chipText, selected && styles.chipTextSelected]}>{category.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  const empty =
    products.status === 'success' ? undefined : products.status === 'empty' ? (
      <View style={styles.emptyBox}>
        <MaterialCommunityIcons name="package-variant" size={36} color={Colors.primary} />
        <Text style={styles.emptyTitle}>{search || categoryId ? 'Produk tidak ditemukan' : 'Belum ada produk'}</Text>
        <Text style={styles.emptyText}>
          {search || categoryId ? 'Coba kata kunci atau kategori lain.' : 'Produk dari toko-toko LetCycle akan tampil di sini.'}
        </Text>
      </View>
    ) : (
      <StateView status={products.status} message={products.error} onRetry={products.retry} />
    );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={[styles.container, { maxWidth: contentMaxWidth }]} onLayout={(event) => setListWidth(event.nativeEvent.layout.width)}>
        <FlatList
          // Jumlah kolom berubah (putar layar/ubah jendela) -> FlatList wajib dipasang ulang.
          {...LIST_PERFORMANCE}
          key={`grid-${numColumns}`}
          data={products.status === 'success' ? products.items : []}
          numColumns={numColumns}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <ProductCard product={item} width={layout === 'list' ? '100%' : itemWidth} variant={layout === 'list' ? 'row' : 'tile'} onPress={openProduct} />
          )}
          columnWrapperStyle={numColumns > 1 ? styles.row : undefined}
          ItemSeparatorComponent={numColumns > 1 ? undefined : ListGap}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          ListFooterComponent={
            products.loadingMore ? <ActivityIndicator color={Colors.primary} style={styles.footer} /> : undefined
          }
          onEndReached={() => void products.loadMore()}
          refreshControl={
            <RefreshControl refreshing={products.refreshing} onRefresh={products.refresh} tintColor={Colors.primary} />
          }
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1, width: '100%', alignSelf: 'center' },
  content: { paddingHorizontal: H_PADDING, paddingTop: Spacing.xl },
  row: { gap: GAP, marginBottom: GAP },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  titleCopy: { flex: 1 },
  eyebrow: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption, letterSpacing: 1.2 },
  title: { marginTop: Spacing.sm, color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.hero },
  subtitle: { marginTop: Spacing.sm, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 20 },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill, backgroundColor: Colors.surface },
  pressed: { opacity: 0.75 },
  badge: {
    position: 'absolute',
    top: 2,
    right: 0,
    minWidth: 20,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    backgroundColor: Colors.orange,
    color: Colors.surface,
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.caption,
    textAlign: 'center',
  },
  search: {
    minHeight: 50,
    marginTop: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surface,
  },
  searchInput: { flex: 1, paddingVertical: Spacing.md, color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.body },
  chips: { gap: Spacing.sm, paddingVertical: Spacing.lg },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  chipSelected: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  chipText: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  chipTextSelected: { color: Colors.surface },
  emptyBox: { alignItems: 'center', gap: Spacing.sm, padding: Spacing.xl, borderRadius: Radius.md, backgroundColor: Colors.surface },
  emptyTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  emptyText: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, textAlign: 'center' },
  footer: { marginVertical: Spacing.lg },
});
