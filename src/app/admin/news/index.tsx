import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminGate } from '@/components/admin/AdminGate';
import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { newsDate } from '@/components/news/NewsCard';
import { LIST_PERFORMANCE } from '@/constants/listPerformance';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone, MAX_FONT_SCALE } from '@/constants/theme';
import { useQuery } from '@/hooks/useQuery';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { AdminNewsService } from '@/lib/supabase/adminService';

const openEditor = (id: number | 'new') => router.push({ pathname: '/admin/news/[id]', params: { id: String(id) } });

export default function AdminNewsScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Kelola Berita" fallbackHref="/admin" />
      <AdminGate>{() => <NewsList />}</AdminGate>
    </SafeAreaView>
  );
}

function NewsList() {
  const { contentMaxWidth } = useResponsive();
  const news = useQuery('admin-news', AdminNewsService.list, 'Berita belum bisa dimuat.');
  const { reload } = news;
  useReloadOnRefocus(reload);

  if (news.status === 'loading') return <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />;
  if (news.status === 'error') {
    return (
      <View style={styles.padded}>
        <StateView status="error" message={news.error} onRetry={news.retry} />
      </View>
    );
  }
  return (
    <View style={[styles.container, { maxWidth: contentMaxWidth }]}>
      <FlatList
        {...LIST_PERFORMANCE}
        data={news.data ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${item.status === 'published' ? 'terbit' : 'draf'}. Ubah berita`}
            onPress={() => openEditor(item.id)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="newspaper-variant-outline" size={22} color={Colors.primary} />
            <View style={styles.flex}>
              <Text style={styles.title} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.meta}>
                {item.status === 'published' && item.publishedAt ? `Terbit ${newsDate.format(new Date(item.publishedAt))}` : 'Draf'}
              </Text>
            </View>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.badge, item.status === 'published' ? styles.badgeOn : styles.badgeOff]}>
              {item.status === 'published' ? 'Terbit' : 'Draf'}
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={<Text style={styles.empty}>Belum ada berita.</Text>}
      />
      <View style={styles.footer}>
        <Button onPress={() => openEditor('new')}>+ Tulis Berita</Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1, width: '100%', alignSelf: 'center' },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  flex: { flex: 1, gap: 2 },
  list: { gap: Spacing.sm, padding: Spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.md, backgroundColor: Colors.surface },
  pressed: { opacity: 0.85 },
  title: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  meta: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  badge: { paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.pill, overflow: 'hidden', fontFamily: FontFamily.semiBold, fontSize: FontSize.caption },
  badgeOn: { backgroundColor: Colors.primaryLight, color: Colors.primary },
  badgeOff: { backgroundColor: Tone.draft.bg, color: Tone.draft.fg },
  empty: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body, textAlign: 'center', marginTop: Spacing.xl },
  footer: { padding: Spacing.lg, borderTopWidth: 1, borderTopColor: Colors.border, backgroundColor: Colors.surface },
});
