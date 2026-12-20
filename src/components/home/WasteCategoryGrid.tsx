import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/common/Card';
import { SectionHeader } from '@/components/common/SectionHeader';
import { wasteCategoryVisual } from '@/components/waste/wasteCategoryVisuals';
import { Colors, FontFamily, Spacing } from '@/constants/theme';
import { useResponsive } from '@/hooks/useResponsive';
import { useWasteCategories } from '@/hooks/useWasteCategories';
import { formatRupiah } from '@/shared/format';

/** Kategori sampah + harga per kg dari Supabase (sama dengan halaman Lokasi di web). */
export function WasteCategoryGrid() {
  const { columns, gridItemWidth } = useResponsive();
  const cardWidth = gridItemWidth(columns(2, 4, 4));
  const { categories, status, error, retry } = useWasteCategories();

  return (
    <View>
      <SectionHeader
        title="Kategori sampah yang diterima"
        description="Harga dapat berubah sesuai kondisi dan titik setor."
      />
      {status === 'loading' ? (
        <ActivityIndicator color={Colors.primary} style={styles.state} />
      ) : status === 'error' ? (
        <View style={styles.errorRow}>
          <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={retry}>
            <Text style={styles.retry}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.grid}>
          {categories.map((category) => {
            const visual = wasteCategoryVisual(category.name);
            return (
              <Card key={category.id} style={{ ...styles.card, width: cardWidth }}>
                <View style={[styles.icon, { backgroundColor: visual.tint }]}>
                  <MaterialCommunityIcons name={visual.icon} size={22} color={visual.color} />
                </View>
                <View>
                  <Text style={styles.name}>{category.name}</Text>
                  <Text style={styles.price}>{formatRupiah(category.pricePerKg)} / kg</Text>
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  card: { minHeight: 145, justifyContent: 'space-between', alignItems: 'flex-start' },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  name: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: 13 },
  price: { marginTop: 5, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: 12 },
  state: { marginVertical: Spacing.xl },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  errorText: { flex: 1, color: Colors.danger, fontFamily: FontFamily.body, fontSize: 13 },
  retry: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: 13 },
});
