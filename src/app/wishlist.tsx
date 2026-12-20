import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { ProductCard } from '@/components/marketplace/ProductCard';
import { LIST_PERFORMANCE } from '@/constants/listPerformance';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useQuery } from '@/hooks/useQuery';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { WishlistService } from '@/lib/supabase/wishlistService';

const PAD = Spacing.lg;
const GAP = Spacing.md;

export default function WishlistScreen() {
  const { user } = useAuth();
  const { contentMaxWidth, columns } = useResponsive();
  const wishlist = useQuery(user ? `wishlist-${user.id}` : null, WishlistService.list, 'Gagal memuat wishlist.');
  const numColumns = columns(2, 3, 4);
  const [width, setWidth] = useState(0);
  const itemWidth = width ? (width - PAD * 2 - GAP * (numColumns - 1)) / numColumns : 0;
  const { reload } = wishlist;
  useReloadOnRefocus(reload);
  const openProduct = useCallback((id: number) => router.push({ pathname: '/product/[id]', params: { id: String(id) } }), []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Wishlist" fallbackHref="/(tabs)/account" />
      <View style={[styles.container, { maxWidth: contentMaxWidth }]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {wishlist.status === 'loading' ? (
          <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
        ) : wishlist.status === 'error' ? (
          <View style={styles.padded}>
            <StateView status="error" message={wishlist.error} onRetry={wishlist.retry} />
          </View>
        ) : (
          <FlatList
            {...LIST_PERFORMANCE}
            key={`wish-${numColumns}`}
            data={wishlist.data ?? []}
            numColumns={numColumns}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => <ProductCard product={item} width={itemWidth} onPress={openProduct} />}
            columnWrapperStyle={styles.row}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <StateView status="empty" message="Belum ada produk favorit. Ketuk ikon hati di halaman produk." onRetry={wishlist.retry} />
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1, width: '100%', alignSelf: 'center' },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  list: { padding: PAD, paddingBottom: Spacing.section },
  row: { gap: GAP, marginBottom: GAP },
});
