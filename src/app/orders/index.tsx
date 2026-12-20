import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { OrderCard } from '@/components/marketplace/OrderCard';
import { LIST_PERFORMANCE, PAGE_SIZE } from '@/constants/listPerformance';
import { Colors, FontFamily, FontSize, Radius, Spacing, MAX_FONT_SCALE } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { OrderService } from '@/lib/supabase/orderService';
import { BUYER_ORDER_TABS } from '@/shared/orderStatus';

/** "Pesanan Saya" (sebagai pembeli) dengan tab status ala marketplace. */
export default function MyOrdersScreen() {
  const { user } = useAuth();
  const { contentMaxWidth } = useResponsive();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tabKey, setTabKey] = useState(BUYER_ORDER_TABS.find((item) => item.key === params.tab)?.key ?? 'unpaid');
  const tab = BUYER_ORDER_TABS.find((item) => item.key === tabKey) ?? BUYER_ORDER_TABS[0];
  const userId = user?.id ?? null;
  const orders = usePagedQuery(
    userId ? `buyer-orders-${userId}-${tab.key}` : null,
    (page, signal) => OrderService.page('buyer', userId ?? '', tab.statuses, page, PAGE_SIZE, signal),
    'Gagal memuat pesanan.',
  );
  const { reload } = orders;

  // Kembali dari detail (mis. setelah bayar) / app aktif lagi > 60 dtk: status terbaru.
  useReloadOnRefocus(reload);
  useRefreshOnForeground(reload);

  const openOrder = useCallback((id: number) => router.push({ pathname: '/orders/[id]', params: { id: String(id) } }), []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Pesanan Saya" fallbackHref="/(tabs)/account" />
      <View style={[styles.container, { maxWidth: contentMaxWidth }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} style={styles.tabBar}>
          {BUYER_ORDER_TABS.map((item) => {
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
            keyExtractor={(order) => String(order.id)}
            renderItem={({ item }) => <OrderCard order={item} counterpart={item.shopName} onPress={openOrder} />}
            contentContainerStyle={styles.list}
            onEndReached={() => void orders.loadMore()}
            ListFooterComponent={orders.loadingMore ? <ActivityIndicator color={Colors.primary} /> : undefined}
            refreshControl={<RefreshControl refreshing={orders.refreshing} tintColor={Colors.primary} onRefresh={orders.refresh} />}
            ListEmptyComponent={
              <View style={styles.empty}>
                <MaterialCommunityIcons name="receipt-text-outline" size={44} color={Colors.primary} />
                <Text style={styles.emptyTitle}>Belum ada pesanan di tab ini</Text>
                <Button onPress={() => router.navigate('/(tabs)/marketplace')}>Belanja di Marketplace</Button>
              </View>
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
  tabBar: { flexGrow: 0 },
  tabs: { gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  tab: { minHeight: 40, justifyContent: 'center', paddingHorizontal: Spacing.lg, borderRadius: Radius.pill, backgroundColor: Colors.surface },
  tabSelected: { backgroundColor: Colors.forest },
  tabText: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  tabTextSelected: { color: Colors.surface },
  list: { gap: Spacing.md, padding: Spacing.lg, paddingBottom: Spacing.section },
  empty: { alignItems: 'center', gap: Spacing.md, marginTop: Spacing.section },
  emptyTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
});
