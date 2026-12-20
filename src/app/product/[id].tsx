import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { QtyStepper } from '@/components/marketplace/QtyStepper';
import { StarRating } from '@/components/marketplace/StarRating';
import { IMAGE_PLACEHOLDER } from '@/constants/images';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { refreshCartCount } from '@/hooks/useCartCount';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { requireLogin } from '@/lib/navigation/returnTo';
import { CartService } from '@/lib/supabase/cartService';
import { ProductService } from '@/lib/supabase/productService';
import { WishlistService } from '@/lib/supabase/wishlistService';
import { showMessage } from '@/lib/ui/dialogs';
import { toast } from '@/lib/ui/toast';
import { errorMessage } from '@/shared/errors';
import { formatRupiah } from '@/shared/format';
import { MarketplaceLimits } from '@/shared/validators/marketplaceValidator';

const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export default function ProductDetailScreen() {
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = Number(idParam);
  const validId = Number.isInteger(id) && id > 0;
  const { user } = useAuth();
  const { width, contentMaxWidth } = useResponsive();
  const product = useQuery(validId ? `product-${id}` : null, (signal) => ProductService.get(id, signal), 'Gagal memuat produk.');
  const reviews = useQuery(validId ? `reviews-${id}` : null, (signal) => ProductService.reviews(id, signal), 'Gagal memuat ulasan.');
  const wish = useQuery(validId && user ? `wish-${id}-${user.id}` : null, () => WishlistService.has(id), 'Gagal memuat wishlist.');
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState<'cart' | 'buy' | null>(null);
  const [imageIndex, setImageIndex] = useState(0);
  const imageWidth = Math.min(width, contentMaxWidth);
  const returnTo = `/product/${id}`;

  const toggleWish = async () => {
    if (!user) return requireLogin(returnTo);
    const next = !wish.data;
    wish.setData(next); // Optimistic update, dibatalkan bila gagal.
    try {
      await WishlistService.set(id, next);
    } catch (error) {
      wish.setData(!next);
      showMessage('Wishlist', errorMessage(error, 'Gagal memperbarui wishlist.'));
    }
  };

  const addToCart = async (mode: 'cart' | 'buy') => {
    if (!user) return requireLogin(returnTo);
    setAdding(mode);
    try {
      await CartService.add(id, qty);
      void refreshCartCount();
      if (mode === 'buy') router.push('/cart');
      else toast.success(`${qty} produk ditambahkan ke keranjang.`);
    } catch (error) {
      showMessage('Gagal menambah ke keranjang', errorMessage(error, 'Coba lagi beberapa saat lagi.'));
    } finally {
      setAdding(null);
    }
  };

  const item = product.data;
  // Week 14 (unexpected state): produk dihapus/diturunkan saat layar dibuka -> kembali ke daftar + toast,
  // bukan layar buntu.
  const unavailable = validId && product.status === 'success' && !item;
  useEffect(() => {
    if (!unavailable) return;
    toast.info('Produk sudah tidak tersedia.');
    router.replace('/(tabs)/marketplace');
  }, [unavailable]);
  const heart = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={wish.data ? 'Hapus dari wishlist' : 'Simpan ke wishlist'}
      aria-selected={!!wish.data}
      onPress={() => void toggleWish()}
      style={styles.heart}>
      <MaterialCommunityIcons name={wish.data ? 'heart' : 'heart-outline'} size={24} color={wish.data ? Colors.danger : Colors.forest} />
    </Pressable>
  );

  if (!validId || product.status === 'error' || (product.status === 'success' && !item)) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScreenHeader title="Produk" fallbackHref="/(tabs)/marketplace" />
        <View style={styles.padded}>
          {product.status === 'error' ? (
            <StateView status="error" message={product.error} onRetry={product.retry} />
          ) : (
            <StateView status="empty" message="Produk tidak ditemukan atau sudah tidak dijual." onRetry={product.retry} />
          )}
        </View>
      </SafeAreaView>
    );
  }

  if (!item) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScreenHeader title="Produk" fallbackHref="/(tabs)/marketplace" />
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
      </SafeAreaView>
    );
  }

  const isOwn = user?.id === item.shop.sellerId;
  const soldOut = item.status !== 'active' || item.stock === 0;
  const maxQty = Math.min(item.stock, MarketplaceLimits.qtyMax);
  const summary = reviews.data;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Detail produk" fallbackHref="/(tabs)/marketplace" right={heart} />
      <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]}>
        {item.imageUrls.length > 0 ? (
          <View>
            <FlatList
              data={item.imageUrls}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(url) => url}
              onMomentumScrollEnd={(event) => setImageIndex(Math.round(event.nativeEvent.contentOffset.x / imageWidth))}
              renderItem={({ item: url, index }) => (
                <Image cachePolicy="memory-disk" placeholder={IMAGE_PLACEHOLDER}
                  source={url}
                  style={{ width: imageWidth, height: imageWidth * 0.85 }}
                  contentFit="cover"
                  transition={150}
                  accessibilityLabel={`Foto ${index + 1} dari ${item.imageUrls.length}, ${item.name}`}
                />
              )}
            />
            {item.imageUrls.length > 1 && (
              <View style={styles.dots}>
                {item.imageUrls.map((url, index) => (
                  <View key={url} style={[styles.dot, index === imageIndex && styles.dotActive]} />
                ))}
              </View>
            )}
          </View>
        ) : (
          <View style={[styles.noImage, { height: imageWidth * 0.6 }]}>
            <MaterialCommunityIcons name="image-off-outline" size={40} color={Colors.secondaryText} />
          </View>
        )}

        <View style={styles.body}>
          <Text style={styles.category}>{item.categoryName.toUpperCase()}</Text>
          <Text accessibilityRole="header" style={styles.name}>{item.name}</Text>
          <Text style={styles.price}>{formatRupiah(item.price)}</Text>
          <View style={styles.metaRow}>
            {summary?.average != null && (
              <View style={styles.metaItem}>
                <StarRating value={summary.average} size={15} />
                <Text style={styles.meta}>
                  {summary.average.toFixed(1).replace('.', ',')} ({summary.count})
                </Text>
              </View>
            )}
            <Text style={styles.meta}>{soldOut ? 'Stok habis' : `Stok ${item.stock}`}</Text>
            {item.weightGram ? <Text style={styles.meta}>{item.weightGram} gram</Text> : null}
          </View>

          <View style={styles.shopCard}>
            {/* Foto profil penjual (profiles.avatar_path, terbuka untuk semua pengguna). */}
            {item.shop.avatarUrl ? (
              <Avatar name={item.shop.shopName} url={item.shop.avatarUrl} size={44} />
            ) : (
              <View style={styles.shopIcon}>
                <MaterialCommunityIcons name="storefront-outline" size={22} color={Colors.primary} />
              </View>
            )}
            <View style={styles.flex}>
              <Text style={styles.shopName}>{item.shop.shopName}</Text>
              {item.shop.shopCity ? <Text style={styles.meta}>{item.shop.shopCity}</Text> : null}
            </View>
          </View>

          <Text style={styles.sectionTitle}>Deskripsi</Text>
          <Text style={styles.description}>{item.description}</Text>

          <Text style={styles.sectionTitle}>Ulasan pembeli</Text>
          {reviews.status === 'loading' ? (
            <ActivityIndicator color={Colors.primary} />
          ) : reviews.status === 'error' ? (
            <Text style={styles.meta}>{reviews.error}</Text>
          ) : summary && summary.reviews.length > 0 ? (
            summary.reviews.map((review) => (
              <View key={review.id} style={styles.review}>
                <View style={styles.reviewTop}>
                  <Avatar name={review.buyerName} url={review.buyerAvatarUrl} size={28} />
                  <Text style={[styles.reviewer, styles.flex]}>{review.buyerName}</Text>
                  <Text style={styles.meta}>{dateFormat.format(new Date(review.createdAt))}</Text>
                </View>
                <StarRating value={review.rating} size={14} />
                {review.comment ? <Text style={styles.reviewText}>{review.comment}</Text> : null}
              </View>
            ))
          ) : (
            <Text style={styles.meta}>Belum ada ulasan.</Text>
          )}
        </View>
      </ScrollView>

      <View style={[styles.actionBar, { maxWidth: contentMaxWidth }]}>
        {isOwn ? (
          <Text style={styles.ownNote}>Ini produk tokomu. Kelola lewat menu Toko Saya di Akun.</Text>
        ) : soldOut ? (
          <Button disabled style={styles.flex}>Stok habis</Button>
        ) : (
          <>
            <QtyStepper value={Math.min(qty, maxQty)} max={maxQty} onChange={setQty} label={item.name} />
            <Button
              variant="outline"
              loading={adding === 'cart'}
              disabled={adding !== null}
              onPress={() => void addToCart('cart')}
              style={styles.cartButton}
              accessibilityLabel="Tambah ke keranjang">
              <MaterialCommunityIcons name="cart-plus" size={22} color={Colors.primary} />
            </Button>
            <Button loading={adding === 'buy'} disabled={adding !== null} onPress={() => void addToCart('buy')} style={styles.flex}>
              Beli Sekarang
            </Button>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  flex: { flex: 1 },
  heart: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scroll: { width: '100%', alignSelf: 'center', paddingBottom: Spacing.xl },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: Spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.border },
  dotActive: { backgroundColor: Colors.primary },
  noImage: { alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  body: { padding: Spacing.xl, gap: Spacing.sm },
  category: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption, letterSpacing: 1.2 },
  name: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.display, lineHeight: 30 },
  price: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.display },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.md },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  meta: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small },
  shopCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
  },
  shopIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.sm, backgroundColor: Colors.primaryLight },
  shopName: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  sectionTitle: { marginTop: Spacing.lg, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  description: { color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 22 },
  review: { gap: Spacing.xs, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  reviewTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  reviewer: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
  reviewText: { color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 20 },
  actionBar: {
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  cartButton: { width: 54, paddingHorizontal: 0 },
  ownNote: { flex: 1, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, textAlign: 'center' },
});
