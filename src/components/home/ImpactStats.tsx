import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/common/Card';
import { SectionHeader } from '@/components/common/SectionHeader';
import { Colors, FontFamily, Spacing } from '@/constants/theme';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { NewsService } from '@/lib/supabase/newsService';
import { formatKg, formatRupiah } from '@/shared/format';
import type { ImpactStats as Stats } from '@/shared/types/news';

type IconName = 'scale-balance' | 'cash-multiple' | 'storefront-outline' | 'map-marker-radius-outline';

function metricsOf(stats: Partial<Stats>): { icon: IconName; value: string; label: string; tone: string }[] {
  const dash = '–';
  return [
    { icon: 'scale-balance', value: stats.completedKg !== undefined ? formatKg(stats.completedKg) : dash, label: 'Sampah selesai disetor', tone: '#E8F0E2' },
    { icon: 'cash-multiple', value: stats.completedValue !== undefined ? formatRupiah(stats.completedValue) : dash, label: 'Estimasi nilai setoran', tone: '#FCEBDD' },
    { icon: 'storefront-outline', value: stats.activeProducts !== undefined ? `${stats.activeProducts} produk` : dash, label: 'Produk daur ulang dijual', tone: '#F0F2D9' },
    { icon: 'map-marker-radius-outline', value: stats.activeTps !== undefined ? `${stats.activeTps} titik` : dash, label: 'TPS & bank sampah', tone: '#E4F0EC' },
  ];
}

/** Dampak dari data NYATA di database (bukan angka contoh): RPC agregat home_impact_stats. */
export function ImpactStats() {
  const { columns, gridItemWidth } = useResponsive();
  const cardWidth = gridItemWidth(columns(2, 4, 4));
  const stats = useQuery('home-impact-stats', NewsService.impactStats, 'Statistik belum bisa dimuat.');

  return (
    <View>
      <SectionHeader title="Dampak yang sudah tercipta" description="Dihitung langsung dari setoran, produk, dan titik setor di LetCycle." />
      {stats.status === 'loading' ? (
        <ActivityIndicator color={Colors.primary} />
      ) : stats.status === 'error' ? (
        <Pressable accessibilityRole="button" onPress={stats.retry}>
          <Text style={styles.error}>{stats.error} Ketuk untuk coba lagi.</Text>
        </Pressable>
      ) : (
        <View style={styles.grid}>
          {metricsOf(stats.data ?? {}).map((metric) => (
            <Card key={metric.label} style={{ ...styles.card, width: cardWidth }}>
              <View style={[styles.icon, { backgroundColor: metric.tone }]}>
                <MaterialCommunityIcons name={metric.icon} size={19} color={Colors.primary} />
              </View>
              <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
                {metric.value}
              </Text>
              <Text style={styles.label}>{metric.label}</Text>
            </Card>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  card: { minHeight: 140, justifyContent: 'center', gap: 8 },
  icon: { width: 37, height: 37, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  value: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: 19, marginTop: 3 },
  label: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: 12 },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: 13 },
});
