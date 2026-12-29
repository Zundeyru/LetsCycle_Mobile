import { StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { formatKg, formatRupiah } from '@/shared/format';

/** Ringkasan dari query agregat (bukan dari halaman riwayat yang sudah dimuat saja). */
export function DepositSummaryCard({ totalValue, totalKg }: { totalValue: number; totalKg: number }) {
  return (
    <View style={styles.summary} accessible accessibilityLabel={`Sudah disetor ${formatKg(totalKg)}, estimasi ${formatRupiah(totalValue)}`}>
      <View style={styles.summaryItem}>
        <Text style={styles.summaryLabel}>Estimasi uang</Text>
        <Text style={styles.summaryValue}>{formatRupiah(totalValue)}</Text>
      </View>
      <View style={styles.summaryDivider} />
      <View style={styles.summaryItem}>
        <Text style={styles.summaryLabel}>Sudah disetor</Text>
        <Text style={styles.summaryValue}>{formatKg(totalKg)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: Radius.md,
    backgroundColor: Colors.forest,
  },
  summaryItem: { flex: 1, gap: 2 },
  summaryDivider: { width: 1, alignSelf: 'stretch', marginHorizontal: Spacing.lg, backgroundColor: 'rgba(255,255,255,0.25)' },
  summaryLabel: { color: Colors.onDarkMuted, fontFamily: FontFamily.medium, fontSize: FontSize.caption },
  summaryValue: { color: Colors.surface, fontFamily: FontFamily.semiBold, fontSize: FontSize.heading },
});
