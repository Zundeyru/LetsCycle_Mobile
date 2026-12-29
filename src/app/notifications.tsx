import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, type Href } from 'expo-router';
import { memo, useCallback, useEffect } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/common/ScreenHeader';
import { PushPermissionBanner } from '@/components/notifications/PushPermissionBanner';
import { StateView } from '@/components/common/StateView';
import { LIST_PERFORMANCE, PAGE_SIZE } from '@/constants/listPerformance';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { refreshUnreadCount } from '@/lib/notifications/pushRegistration';
import { NotificationService } from '@/lib/supabase/notificationService';
import { showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';
import type { NotificationCategory } from '@/shared/notificationRoutes';
import type { NotificationDto } from '@/shared/types/notifications';
import { useAppStore } from '@/store/appStore';
import { logger } from '@/lib/logger';

const ICON: Record<NotificationCategory, 'package-variant-closed' | 'scale-balance' | 'newspaper-variant-outline'> = {
  orders: 'package-variant-closed',
  deposits: 'scale-balance',
  news: 'newspaper-variant-outline',
};
const dateTime = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const Row = memo(function Row({ item, onPress }: { item: NotificationDto; onPress(item: NotificationDto): void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.read ? '' : 'Belum dibaca. '}${item.title}. ${item.body}`}
      onPress={() => onPress(item)}
      style={({ pressed }) => [styles.row, !item.read && styles.unread, pressed && styles.pressed]}>
      <View style={styles.icon}>
        <MaterialCommunityIcons name={ICON[item.category]} size={20} color={Colors.primary} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.title, !item.read && styles.titleUnread]}>{item.title}</Text>
        <Text style={styles.body}>{item.body}</Text>
        <Text style={styles.time}>{dateTime.format(new Date(item.createdAt))}</Text>
      </View>
      {!item.read && <View style={styles.dot} accessibilityElementsHidden />}
    </Pressable>
  );
});

/** Riwayat notifikasi (tabel notifications, sama dengan web): belum dibaca, tandai dibaca, buka tujuan. */
export default function NotificationsScreen() {
  const { contentMaxWidth } = useResponsive();
  const unreadCount = useAppStore((state) => state.unreadCount);
  const notifications = usePagedQuery(
    'notifications',
    (page, signal) => NotificationService.list(page, PAGE_SIZE, signal),
    'Gagal memuat notifikasi.',
  );
  const { items, setItems, status, error, reload } = notifications;
  // Kembali ke layar ini / app aktif lagi -> daftar & badge terbaru.
  const reloadAll = useCallback(() => {
    reload();
    void refreshUnreadCount();
  }, [reload]);
  useReloadOnRefocus(reloadAll);
  useRefreshOnForeground(reloadAll);
  useEffect(() => {
    void refreshUnreadCount();
  }, []);

  const open = useCallback(async (item: NotificationDto) => {
    if (!item.read) {
      setItems((previous) => previous.map((row) => (row.id === item.id ? { ...row, read: true } : row)));
      NotificationService.markRead(item.id)
        .then(refreshUnreadCount)
        .catch((markError: unknown) => logger.warn('Gagal menandai dibaca:', markError));
    }
    let url = item.url;
    // Notifikasi lama dari web hanya membawa kode pesanan: cari detailnya.
    if (item.orderCode && (url === '/orders' || url === '/shop/orders')) {
      const id = await NotificationService.orderIdByCode(item.orderCode).catch(() => null);
      if (id) url = `/orders/${id}`;
    }
    if (url !== '/notifications') router.push(url as Href);
  }, [setItems]);

  const markAll = async () => {
    const previous = items;
    setItems((rows) => rows.map((row) => ({ ...row, read: true })));
    try {
      await NotificationService.markAllRead();
      await refreshUnreadCount();
    } catch (markError) {
      setItems(previous);
      showMessage('Gagal', errorMessage(markError, 'Notifikasi belum bisa ditandai dibaca.'));
    }
  };

  const hasUnread = items.some((item) => !item.read) || unreadCount > 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScreenHeader
        title="Notifikasi"
        fallbackHref="/(tabs)/account"
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tandai semua sudah dibaca"
            disabled={!hasUnread}
            onPress={() => void markAll()}
            style={[styles.headerAction, !hasUnread && styles.disabled]}>
            <MaterialCommunityIcons name="email-open-multiple-outline" size={22} color={Colors.forest} />
          </Pressable>
        }
      />
      <View style={[styles.container, { maxWidth: contentMaxWidth }]}>
        {/* Ajakan izin push: tetap muncul walau dulu menekan "Nanti" (riwayat tetap tampil di bawahnya). */}
        <PushPermissionBanner />
        {status === 'loading' ? (
          <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
        ) : status === 'error' ? (
          <View style={styles.padded}>
            <StateView status="error" message={error} onRetry={notifications.retry} />
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => <Row item={item} onPress={(row) => void open(row)} />}
            contentContainerStyle={styles.list}
            {...LIST_PERFORMANCE}
            onEndReached={() => void notifications.loadMore()}
            ListFooterComponent={notifications.loadingMore ? <ActivityIndicator color={Colors.primary} /> : undefined}
            refreshControl={
              <RefreshControl refreshing={notifications.refreshing} tintColor={Colors.primary} onRefresh={notifications.refresh} />
            }
            ListEmptyComponent={
              <View style={styles.empty}>
                <MaterialCommunityIcons name="bell-outline" size={44} color={Colors.primary} />
                <Text style={styles.emptyText}>Belum ada notifikasi.</Text>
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
  flex: { flex: 1, gap: 2 },
  headerAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.35 },
  list: { gap: Spacing.sm, padding: Spacing.lg, paddingBottom: Spacing.section },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.md, backgroundColor: Colors.surface },
  unread: { backgroundColor: Colors.primaryLight },
  pressed: { opacity: 0.85 },
  icon: { width: 40, height: 40, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.surface },
  title: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  titleUnread: { fontFamily: FontFamily.semiBold, color: Colors.forest },
  body: { color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  time: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  dot: { width: 10, height: 10, marginTop: 6, borderRadius: 5, backgroundColor: Colors.orange },
  empty: { alignItems: 'center', gap: Spacing.md, marginTop: Spacing.section },
  emptyText: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body },
});
