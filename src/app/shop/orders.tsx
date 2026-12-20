import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { OrderCard } from '@/components/marketplace/OrderCard';
import { ShopGate } from '@/components/shop/ShopGate';
import { LIST_PERFORMANCE, PAGE_SIZE } from '@/constants/listPerformance';
import { Colors, FontFamily, FontSize, Radius, Spacing, MAX_FONT_SCALE } from '@/constants/theme';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { OrderService } from '@/lib/supabase/orderService';
import { SELLER_ORDER_TABS } from '@/shared/orderStatus';

const openOrder = (id: number) => router.push({ pathname: '/orders/[id]', params: { id: String(id) } });

/** Pesanan masuk ke toko. Proses & input resi dilakukan di layar detail pesanan (sama dengan pembeli). */
export default function SellerOrdersScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Pesanan Masuk" fallbackHref="/shop" />
      <ShopGate>{(user) => <SellerOrders userId={user.id} />}</ShopGate>
    </SafeAreaView>
  );
}

function SellerOrders({ userId }: { userId: string }) {
  const { contentMaxWidth } = useResponsive();
  const [tabKey, setTabKey] = useState(SELLER_ORDER_TABS[0].key);
  const tab = SELLER_ORDER_TABS.find((item) => item.key === tabKey) ?? SELLER_ORDER_TABS[0];
  const orders = usePagedQuery(
    `seller-orders-${userId}-${tab.key}`,
    (page, signal) => OrderService.page('seller', userId, tab.statuses, page, PAGE_SIZE, signal),
    'Gagal memuat pesanan.',
  );
  const { reload } = orders;
  useReloadOnRefocus(reload);
  useRefreshOnForeground(reload);

  return (
    <View style={[styles.container, { maxWidth: contentMaxWidth }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabBar} contentContainerStyle={styles.tabs}>
        {SELLER_ORDER_TABS.map((item) => {
          const selected = item.key === tab.key;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              aria-selected={selected}
              onPress={() => setTabKey(item.key)}
              style={[styles.tab, selected && styles.tabSelected]}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.tabText, selected && styles.tabTextSelected]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {orders.status === 'loading' ? (
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
      ) : orders.status === 'error' ? (
        <View style={styles.padded}>
          <StateView status="error" message={orders.error} onRetry={orders.retry} />
        </View>
      ) : (
        <FlatList
          {...LIST_PERFORMANCE}
          data={orders.items}
          onEndReached={() => void orders.loadMore()}
          ListFooterComponent={orders.loadingMore ? <ActivityIndicator color={Colors.primary} /> : undefined}
          refreshControl={<RefreshControl refreshing={orders.refreshing} tintColor={Colors.primary} onRefresh={orders.refresh} />}
          keyExtractor={(order) => String(order.id)}
          renderItem={({ item }) => <OrderCard order={item} counterpart={`Pembeli: ${item.buyerName}`} onPress={openOrder} />}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <MaterialCommunityIcons name="clipboard-check-outline" size={44} color={Colors.primary} />
              <Text style={styles.emptyText}>Tidak ada pesanan di tab ini.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1, width: '100%', alignSelf: 'center' },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  tabBar: { flexGrow: 0 },
  tabs: { gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  tab: { minHeight: 40, justifyContent: 'center', paddingHorizontal: Spacing.lg, borderRadius: Radius.pill, backgroundColor: Colors.surface },
  tabSelected: { backgroundColor: Colors.forest },
  tabText: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  tabTextSelected: { color: Colors.surface },
  list: { gap: Spacing.md, padding: Spacing.lg, paddingBottom: Spacing.section },
  empty: { alignItems: 'center', gap: Spacing.md, marginTop: Spacing.section },
  emptyText: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body },
});
