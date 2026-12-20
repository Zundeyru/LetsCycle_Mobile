import { router } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { NewsCard } from '@/components/news/NewsCard';
import { LIST_PERFORMANCE } from '@/constants/listPerformance';
import { Colors, Spacing } from '@/constants/theme';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { NewsService } from '@/lib/supabase/newsService';

const NEWS_PAGE_SIZE = 10;
const Gap = () => <View style={{ height: Spacing.md }} />;

/** Semua berita terbit, terbaru dulu, dengan infinite scroll (range() Supabase + onEndReached). */
export default function NewsListScreen() {
  const { contentMaxWidth } = useResponsive();
  const news = usePagedQuery('news', (page, signal) => NewsService.listPublished(page, NEWS_PAGE_SIZE, signal), 'Berita belum bisa dimuat.');
  const openNews = useCallback((id: number) => router.push({ pathname: '/news/[id]', params: { id: String(id) } }), []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Berita" fallbackHref="/(tabs)" />
      <View style={[styles.container, { maxWidth: contentMaxWidth }]}>
        {news.status === 'loading' ? (
          <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
        ) : news.status === 'error' ? (
          <View style={styles.padded}>
            <StateView status="error" message={news.error} onRetry={news.retry} />
          </View>
        ) : (
          <FlatList
            {...LIST_PERFORMANCE}
            initialNumToRender={4}
            data={news.items}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => <NewsCard news={item} onPress={openNews} />}
            ItemSeparatorComponent={Gap}
            contentContainerStyle={styles.list}
            onEndReached={() => void news.loadMore()}
            ListFooterComponent={news.loadingMore ? <ActivityIndicator color={Colors.primary} /> : undefined}
            refreshControl={<RefreshControl refreshing={news.refreshing} tintColor={Colors.primary} onRefresh={news.refresh} />}
            ListEmptyComponent={<StateView status="empty" message="Belum ada berita yang terbit." onRetry={news.retry} />}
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
  list: { padding: Spacing.lg, paddingBottom: Spacing.section },
});
