import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View, type DimensionValue } from 'react-native';

import { IMAGE_PLACEHOLDER } from '@/constants/images';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import type { NewsSummaryDto } from '@/shared/types/news';

export const newsDate = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

interface NewsCardProps {
  news: NewsSummaryDto;
  width?: DimensionValue;
  onPress(id: number): void;
}

export const NewsCard = memo(function NewsCard({ news, width = '100%', onPress }: NewsCardProps) {
  const date = news.publishedAt ? newsDate.format(new Date(news.publishedAt)) : 'Draf';
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${news.title}, ${date}. Baca berita`}
      onPress={() => onPress(news.id)}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.pressed]}>
      <View style={styles.cover}>
        {news.coverUrl ? (
          <Image cachePolicy="memory-disk" placeholder={IMAGE_PLACEHOLDER} source={news.coverUrl} style={styles.image} contentFit="cover" transition={150} recyclingKey={String(news.id)} />
        ) : (
          <MaterialCommunityIcons name="newspaper-variant-outline" size={36} color={Colors.primary} />
        )}
      </View>
      <View style={styles.body}>
        <Text style={styles.date}>{date}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {news.title}
        </Text>
        {news.excerpt ? (
          <Text style={styles.excerpt} numberOfLines={2}>
            {news.excerpt}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { borderRadius: Radius.md, overflow: 'hidden', backgroundColor: Colors.surface, boxShadow: '0px 4px 12px rgba(23, 51, 41, 0.07)' },
  pressed: { opacity: 0.85 },
  cover: { height: 140, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  image: { width: '100%', height: '100%' },
  body: { gap: Spacing.xs, padding: Spacing.md },
  date: { color: Colors.primary, fontFamily: FontFamily.medium, fontSize: FontSize.caption },
  title: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title, lineHeight: 21 },
  excerpt: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
});
