import { router } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { SectionHeader } from '@/components/common/SectionHeader';
import { NewsCard } from '@/components/news/NewsCard';
import { Colors, FontFamily, Spacing } from '@/constants/theme';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { NewsService } from '@/lib/supabase/newsService';

const Separator = () => <View style={styles.separator} />;

/** "Berita lingkungan terbaru" di Beranda: 5 berita terbit terakhir dari tabel news. */
export function NewsSection() {
  const { isTablet } = useResponsive();
  const news = useQuery('home-news', (signal) => NewsService.listPublished(0, 5, signal), 'Berita belum bisa dimuat.');
  const openNews = useCallback((id: number) => router.push({ pathname: '/news/[id]', params: { id: String(id) } }), []);
  const items = news.data?.items ?? [];
  const cardWidth = isTablet ? 320 : 260;

  return (
    <View>
      <View style={styles.headerRow}>
        <View style={styles.flex}>
          <SectionHeader title="Berita lingkungan terbaru" description="Kabar dan tips daur ulang dari tim LetCycle." />
        </View>
        {items.length > 0 && (
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/news')} style={styles.more}>
            <Text style={styles.moreText}>Lihat semua</Text>
          </Pressable>
        )}
      </View>
      {news.status === 'loading' ? (
        <ActivityIndicator color={Colors.primary} />
      ) : news.status === 'error' ? (
        <Pressable accessibilityRole="button" onPress={news.retry}>
          <Text style={styles.error}>{news.error} Ketuk untuk coba lagi.</Text>
        </Pressable>
      ) : items.length === 0 ? (
        <Text style={styles.empty}>Belum ada berita.</Text>
      ) : (
        // FlatList horizontal (Week 13), bukan .map() di ScrollView: kartu di luar layar tidak dirender dulu.
        <FlatList
          horizontal
          data={items}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => <NewsCard news={item} width={cardWidth} onPress={openNews} />}
          // Lebar kartu tetap -> getItemLayout bisa dipakai (posisi item dihitung tanpa mengukur).
          ItemSeparatorComponent={Separator}
          getItemLayout={(_, index) => ({ length: cardWidth, offset: (cardWidth + Spacing.md) * index, index })}
          initialNumToRender={2}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  flex: { flex: 1 },
  more: { minHeight: 44, justifyContent: 'center' },
  moreText: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: 14 },
  row: { paddingBottom: Spacing.sm },
  separator: { width: Spacing.md },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: 13 },
  empty: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: 14 },
});
