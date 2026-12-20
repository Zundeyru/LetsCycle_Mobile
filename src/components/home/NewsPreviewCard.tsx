import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { IMAGE_PLACEHOLDER } from '@/constants/images';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import type { Section } from '@/hooks/useHomeDashboard';
import type { NewsSummaryDto } from '@/shared/types/news';

import { homeStyles } from './homeStyles';
import { SectionError } from './SectionError';
import { SectionHeader } from './SectionHeader';
import { SkeletonBlock } from './SkeletonBlock';

interface NewsPreviewCardProps {
  news: Section<NewsSummaryDto | null>;
  onSeeAll: () => void;
  onOpen: (id: number) => void;
  onRetry: () => void;
}

/** Berita terbaru (status published). Bila belum ada berita, bagian ini disembunyikan. */
export function NewsPreviewCard({ news, onSeeAll, onOpen, onRetry }: NewsPreviewCardProps) {
  if (news.status === 'success' && !news.data) return null;
  const item = news.data;
  const date = item ? new Date(item.publishedAt ?? item.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  return (
    <View style={styles.section}>
      <SectionHeader title="Kabar lingkungan" linkLabel="Lihat semua" linkAccessibilityLabel="Lihat semua berita" onPressLink={onSeeAll} />
      {news.status === 'error' ? (
        <View style={homeStyles.card}>
          <SectionError message={news.error ?? 'Berita belum bisa dimuat.'} onRetry={onRetry} />
        </View>
      ) : !item ? (
        <View style={[homeStyles.card, styles.row]}>
          <SkeletonBlock width={86} height={86} radius={13} />
          <View style={styles.copy}>
            <SkeletonBlock width="30%" height={11} />
            <SkeletonBlock height={14} />
            <SkeletonBlock width="60%" height={12} />
          </View>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Berita: ${item.title}, ${date}`}
          onPress={() => onOpen(item.id)}
          style={({ pressed }) => [homeStyles.card, styles.row, pressed && homeStyles.pressed]}>
          <Image
            source={item.coverUrl ? { uri: item.coverUrl } : null}
            style={styles.image}
            contentFit="cover"
            cachePolicy="memory-disk"
            placeholder={IMAGE_PLACEHOLDER}
            transition={150}
            accessible={false}
          />
          <View style={styles.copy}>
            {/* Tabel news tidak punya kolom kategori, jadi labelnya umum. */}
            <Text style={styles.label}>BERITA</Text>
            <Text numberOfLines={2} style={styles.title}>
              {item.title}
            </Text>
            <Text style={styles.meta}>{date}</Text>
          </View>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  image: { width: 86, height: 86, borderRadius: 13, backgroundColor: Colors.primarySoft },
  copy: { flex: 1, gap: Spacing.xs },
  label: { color: Colors.primaryDark, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption, letterSpacing: 1 },
  title: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body, lineHeight: 20 },
  meta: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.caption },
});
