import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import type { Section } from '@/hooks/useHomeDashboard';
import { formatRupiah } from '@/shared/format';
import type { WasteCategoryDto } from '@/shared/types/wasteCategories';

import { homeStyles } from './homeStyles';
import { SectionError } from './SectionError';
import { SectionHeader } from './SectionHeader';
import { SkeletonBlock } from './SkeletonBlock';

interface WastePriceCardProps {
  prices: Section<WasteCategoryDto[]>;
  onSeeAll: () => void;
  onRetry: () => void;
}

/** Harga per kg dari tabel waste_categories (dikelola admin, sama dengan web). */
export function WastePriceCard({ prices, onSeeAll, onRetry }: WastePriceCardProps) {
  return (
    <View style={homeStyles.card}>
      <SectionHeader title="Harga sampah hari ini" linkLabel="Lihat semua" linkAccessibilityLabel="Lihat semua harga sampah" onPressLink={onSeeAll} />
      {prices.status === 'loading' ? (
        <View style={styles.skeleton}>
          {[0, 1, 2].map((index) => (
            <SkeletonBlock key={index} height={18} />
          ))}
        </View>
      ) : prices.status === 'error' ? (
        <SectionError message={prices.error ?? 'Harga sampah belum bisa dimuat.'} onRetry={onRetry} />
      ) : !prices.data?.length ? (
        <Text style={homeStyles.muted}>Belum ada kategori sampah.</Text>
      ) : (
        <View>
          {prices.data.map((category, index) => (
            <Fragment key={category.id}>
              {index > 0 && <View style={homeStyles.divider} />}
              <View style={styles.row} accessible accessibilityLabel={`${category.name}, ${formatRupiah(category.pricePerKg)} per kilogram`}>
                <Text numberOfLines={2} style={styles.name}>
                  {category.name}
                </Text>
                <Text style={styles.price}>
                  {formatRupiah(category.pricePerKg)}
                  <Text style={styles.unit}> /kg</Text>
                </Text>
              </View>
            </Fragment>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: { gap: 18, marginTop: Spacing.md },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  name: { flex: 1, color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.body },
  price: { color: Colors.primaryDark, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  unit: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.caption },
});
