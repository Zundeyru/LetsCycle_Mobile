import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import type { Section } from '@/hooks/useHomeDashboard';
import { formatKg, formatRupiah } from '@/shared/format';
import type { DepositDto } from '@/shared/types/deposits';

import { homeStyles } from './homeStyles';
import { SectionError } from './SectionError';
import { SectionHeader } from './SectionHeader';
import { SkeletonBlock } from './SkeletonBlock';
import { DEPOSIT_STATUS_LABEL, DepositStatusChip } from './StatusChip';

interface LastDepositCardProps {
  deposit: Section<DepositDto | null>;
  onOpenHistory: () => void;
  onRetry: () => void;
}

export function LastDepositCard({ deposit, onOpenHistory, onRetry }: LastDepositCardProps) {
  const item = deposit.data;
  return (
    <View style={[homeStyles.card, styles.card]}>
      <SectionHeader
        title="Setoran terakhir"
        linkLabel="Riwayat"
        linkAccessibilityLabel="Buka riwayat setoran"
        onPressLink={onOpenHistory}
      />
      {deposit.status === 'loading' ? (
        <View style={styles.row}>
          <SkeletonBlock width={52} height={52} radius={14} />
          <View style={styles.copy}>
            <SkeletonBlock width="70%" height={16} />
            <SkeletonBlock width="50%" height={12} />
          </View>
        </View>
      ) : deposit.status === 'error' ? (
        <SectionError message={deposit.error ?? 'Setoran terakhir belum bisa dimuat.'} onRetry={onRetry} />
      ) : !item ? (
        <Text style={homeStyles.muted}>Belum ada setoran. Ketuk Catat setoran untuk mulai.</Text>
      ) : (
        <LastDepositRow deposit={item} />
      )}
    </View>
  );
}

function LastDepositRow({ deposit }: { deposit: DepositDto }) {
  const date = new Date(deposit.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  const meta = [date, deposit.tpsName].filter(Boolean).join(' · ');
  const value = formatRupiah(deposit.estimatedValue);
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${deposit.categoryName} ${formatKg(deposit.weightKg)}, ${meta}, ${DEPOSIT_STATUS_LABEL[deposit.status]}, estimasi ${value}`}>
      <View style={styles.icon}>
        <MaterialCommunityIcons name="recycle-variant" size={26} color={Colors.primaryDark} />
      </View>
      <View style={styles.copy}>
        <Text numberOfLines={2} style={styles.title}>
          {deposit.categoryName} · {formatKg(deposit.weightKg)}
        </Text>
        <Text numberOfLines={1} style={styles.meta}>
          {meta}
        </Text>
      </View>
      <View style={styles.side}>
        <DepositStatusChip status={deposit.status} />
        <Text style={styles.value}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  icon: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primarySoft },
  copy: { flex: 1, gap: 6 },
  title: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.title, lineHeight: 21 },
  meta: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.small },
  side: { alignItems: 'flex-end', gap: 6 },
  value: { color: Colors.primaryDark, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
});
