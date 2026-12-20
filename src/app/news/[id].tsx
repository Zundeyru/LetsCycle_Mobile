import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { newsDate } from '@/components/news/NewsCard';
import { IMAGE_PLACEHOLDER } from '@/constants/images';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { NewsService } from '@/lib/supabase/newsService';

/** Detail berita (juga tujuan push "Berita baru": data.url = /news/<id>). */
export default function NewsDetailScreen() {
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = Number(idParam);
  const validId = Number.isInteger(id) && id > 0;
  const { contentMaxWidth } = useResponsive();
  const news = useQuery(validId ? `news-${id}` : null, (signal) => NewsService.get(id, signal), 'Berita belum bisa dimuat.');
  const item = news.data;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Berita" fallbackHref="/news" />
      {!validId || news.status === 'error' || (news.status === 'success' && !item) ? (
        <View style={styles.padded}>
          <StateView
            status={news.status === 'error' ? 'error' : 'empty'}
            message={news.status === 'error' ? news.error : 'Berita tidak ditemukan atau belum terbit.'}
            onRetry={news.retry}
          />
        </View>
      ) : !item ? (
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
      ) : (
        <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]}>
          {item.coverUrl ? (
            <Image cachePolicy="memory-disk" placeholder={IMAGE_PLACEHOLDER} source={item.coverUrl} style={styles.cover} contentFit="cover" accessibilityLabel={`Sampul berita ${item.title}`} />
          ) : null}
          <Text style={styles.date}>{item.publishedAt ? newsDate.format(new Date(item.publishedAt)) : 'Draf (belum terbit)'}</Text>
          <Text accessibilityRole="header" style={styles.title}>{item.title}</Text>
          {item.excerpt ? <Text style={styles.excerpt}>{item.excerpt}</Text> : null}
          <Text style={styles.content} selectable>
            {item.content}
          </Text>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.xl, gap: Spacing.md, paddingBottom: Spacing.section },
  cover: { width: '100%', aspectRatio: 16 / 9, borderRadius: Radius.md },
  date: { color: Colors.primary, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  title: { color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.display, lineHeight: 34 },
  excerpt: { color: Colors.secondaryText, fontFamily: FontFamily.medium, fontSize: FontSize.title, lineHeight: 23 },
  content: { color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.title, lineHeight: 25 },
});
