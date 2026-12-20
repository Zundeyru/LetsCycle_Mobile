import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Skeleton } from '@/components/common/Skeleton';
import { homeStyles } from '@/components/home/homeStyles';
import { wasteCategoryVisual } from '@/components/waste/wasteCategoryVisuals';
import { Colors, FontFamily, FontSize, Spacing, Radius } from '@/constants/theme';
import { useWasteCategories } from '@/hooks/useWasteCategories';
import { formatRupiah } from '@/shared/format';

/** Langkah umum sebelum menyetor (berlaku untuk semua kategori). */
const STEPS = [
  'Pisahkan sampah per jenis: plastik, kertas, logam, kaca, dan organik.',
  'Kosongkan dan bilas wadah bekas makanan atau minuman, lalu keringkan.',
  'Lipat kardus dan pipihkan botol agar tidak memakan tempat.',
  'Simpan sampah dalam keadaan kering supaya tidak berbau dan nilainya tidak turun.',
  'Bawa ke TPS atau bank sampah, lalu catat setoranmu di tab Setoran.',
];

/**
 * Panduan Pilah: langkah umum + daftar kategori yang diterima beserta harga per kg.
 * Kategori dan harganya diambil dari tabel waste_categories (dikelola admin, sama dengan web).
 */
export default function SortingGuideScreen() {
  const { categories, status, error, retry } = useWasteCategories();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Panduan Pilah" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[homeStyles.card, styles.card]}>
          <Text accessibilityRole="header" style={styles.title}>
            Sebelum menyetor
          </Text>
          {STEPS.map((step, index) => (
            <View key={step} style={styles.step}>
              <Text style={styles.stepNumber}>{index + 1}</Text>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>

        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Kategori yang diterima
        </Text>
        {status === 'loading' ? (
          <View style={styles.skeletons}>{[0, 1, 2].map((index) => <Skeleton key={index} height={84} radius={Radius.lg} />)}</View>
        ) : status === 'error' ? (
          <View style={[homeStyles.card, styles.card]}>
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
            <Button onPress={retry}>Coba lagi</Button>
          </View>
        ) : categories.length === 0 ? (
          <Text style={homeStyles.muted}>Belum ada kategori sampah.</Text>
        ) : (
          categories.map((category) => {
            const visual = wasteCategoryVisual(category.name);
            return (
              <View key={category.id} style={[homeStyles.card, styles.category]}>
                <View style={[styles.icon, { backgroundColor: visual.tint }]}>
                  <MaterialCommunityIcons name={visual.icon} size={24} color={visual.color} />
                </View>
                <View style={styles.categoryCopy}>
                  <Text style={styles.categoryName}>{category.name}</Text>
                  {category.description ? <Text style={styles.description}>{category.description}</Text> : null}
                  <Text style={styles.price}>
                    {formatRupiah(category.pricePerKg)}
                    <Text style={styles.unit}> /kg</Text>
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  skeletons: { gap: 12 },
  safeArea: { flex: 1, backgroundColor: Colors.background },
  content: { width: '100%', maxWidth: 520, alignSelf: 'center', padding: Spacing.lg, gap: 14 },
  card: { gap: Spacing.md },
  title: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  step: { flexDirection: 'row', gap: Spacing.md },
  stepNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    overflow: 'hidden',
    textAlign: 'center',
    lineHeight: 26,
    backgroundColor: Colors.primarySoft,
    color: Colors.primaryDark,
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.small,
  },
  stepText: { flex: 1, color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 21 },
  sectionTitle: { marginTop: Spacing.xs, color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
  category: { flexDirection: 'row', gap: Spacing.md },
  icon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  categoryCopy: { flex: 1, gap: Spacing.xs },
  categoryName: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  description: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 20 },
  price: { color: Colors.primaryDark, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  unit: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.caption },
});
