import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { wasteCategoryVisual } from '@/components/waste/wasteCategoryVisuals';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { formatKg, formatRupiah } from '@/shared/format';
import type { DepositDto } from '@/shared/types/deposits';

interface DepositRowProps {
  deposit: DepositDto;
  updating: boolean;
  onToggle(): void;
}

const STATUS_LABEL: Record<DepositDto['status'], string> = {
  scheduled: 'Menunggu ditimbang',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

/** Satu baris riwayat setoran; ketuk untuk menandai selesai / menunggu ditimbang. */
export function DepositRow({ deposit, updating, onToggle }: DepositRowProps) {
  const visual = wasteCategoryVisual(deposit.categoryName);
  const done = deposit.status === 'completed';
  const cancelled = deposit.status === 'cancelled';
  const date = new Date(deposit.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  const value = formatRupiah(deposit.estimatedValue);
  const meta = [formatKg(deposit.weightKg), date, deposit.tpsName, deposit.hasPhoto ? 'ada foto bukti' : null].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityRole="checkbox"
      aria-checked={done}
      aria-busy={updating}
      aria-disabled={cancelled}
      accessibilityLabel={`${deposit.categoryName} ${formatKg(deposit.weightKg)}, ${value}, ${STATUS_LABEL[deposit.status]}`}
      accessibilityHint={cancelled ? undefined : done ? 'Tandai menunggu ditimbang' : 'Tandai sudah disetor'}
      disabled={updating || cancelled}
      onPress={onToggle}
      style={({ pressed }) => [styles.row, done && styles.rowDone, cancelled && styles.rowCancelled, pressed && styles.pressed]}>
      <View style={[styles.rowIcon, { backgroundColor: visual.tint }]}>
        <MaterialCommunityIcons name={visual.icon} size={22} color={visual.color} />
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{deposit.categoryName}</Text>
        <Text style={styles.rowMeta}>{meta}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
      {updating ? (
        <ActivityIndicator size="small" color={Colors.primary} />
      ) : (
        <View style={[styles.statusPill, done && styles.statusPillDone, cancelled && styles.statusPillCancelled]}>
          <MaterialCommunityIcons
            name={done ? 'check-circle' : cancelled ? 'close-circle-outline' : 'clock-outline'}
            size={14}
            color={done ? Colors.surface : cancelled ? Colors.secondaryText : Colors.forest}
          />
          <Text style={[styles.statusText, done && styles.statusTextDone, cancelled && styles.statusTextCancelled]}>
            {STATUS_LABEL[deposit.status]}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderLeftWidth: 4,
    borderLeftColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  rowDone: { borderLeftColor: Colors.primary },
  rowCancelled: { opacity: 0.7 },
  rowIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  // Kolom teks minimal separuh baris; label status boleh turun 2 baris.
  rowCopy: { flex: 1, minWidth: '50%', gap: 2 },
  rowTitle: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  rowMeta: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  rowValue: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
  statusPill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primaryLight,
  },
  statusPillDone: { backgroundColor: Colors.primary },
  statusPillCancelled: { backgroundColor: Colors.border },
  statusText: { flexShrink: 1, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption },
  statusTextDone: { color: Colors.surface },
  statusTextCancelled: { color: Colors.secondaryText },
  pressed: { opacity: 0.75 },
});
