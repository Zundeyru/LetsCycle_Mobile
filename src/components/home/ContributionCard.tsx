import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing, Shadow, MAX_FONT_SCALE } from '@/constants/theme';
import type { Section } from '@/hooks/useHomeDashboard';
import { useResponsive } from '@/hooks/useResponsive';
import type { ContributionSummary } from '@/lib/home/homeDataSource';
import { formatRupiah } from '@/shared/format';

import { homeStyles } from './homeStyles';
import { SectionError } from './SectionError';
import { SkeletonBlock } from './SkeletonBlock';

interface ContributionCardProps {
  isGuest: boolean;
  summary: Section<ContributionSummary>;
  /** Belum ada satu pun setoran (status apa pun). */
  neverDeposited: boolean;
  onRecord: () => void;
  onLogin: () => void;
  onRetry: () => void;
}

const kg = (value: number) => value.toLocaleString('id-ID', { maximumFractionDigits: 2 });

/** Kartu kontribusi yang ditumpuk di atas header. Hanya mencatat (tanpa target/kuota). */
export function ContributionCard({ isGuest, summary, neverDeposited, onRecord, onLogin, onRetry }: ContributionCardProps) {
  if (isGuest) {
    return (
      <View style={styles.card}>
        <Text style={styles.guestText}>Masuk untuk mencatat setoran dan melihat kontribusimu</Text>
        <PrimaryButton label="Masuk" icon="login" onPress={onLogin} />
      </View>
    );
  }

  const data = summary.data;
  return (
    <View style={styles.card}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>Kontribusimu sejauh ini</Text>
        <MaterialCommunityIcons name="leaf" size={20} color={Colors.primary} />
      </View>

      {summary.status === 'error' ? (
        <SectionError message={summary.error ?? 'Kontribusi belum bisa dimuat.'} onRetry={onRetry} />
      ) : (
        <View
          style={styles.stats}
          accessible
          accessibilityLabel={
            data
              ? `${kg(data.totalKg)} kilogram sampah disetor, ${data.count} kali setor, estimasi nilai ${formatRupiah(data.totalValue)}`
              : 'Memuat kontribusi'
          }>
          <Stat value={data ? `${kg(data.totalKg)} kg` : null} label="sampah disetor" />
          <View style={styles.separator} />
          <Stat value={data ? String(data.count) : null} label="kali setor" />
          <View style={styles.separator} />
          <Stat value={data ? formatRupiah(data.totalValue) : null} label="estimasi nilai" />
        </View>
      )}
      {neverDeposited && <Text style={styles.hint}>Setoran pertamamu akan tercatat di sini</Text>}

      <PrimaryButton label="Catat setoran" icon="plus" onPress={onRecord} />
    </View>
  );
}

function Stat({ value, label }: { value: string | null; label: string }) {
  // HP sempit (< 400 dp, mis. 360 dp): angka dikecilkan agar tiga kolom muat tanpa terpotong (terukur di 360x640).
  const compact = useResponsive().width < 400;
  return (
    <View style={styles.stat}>
      {value === null ? (
        <SkeletonBlock width="70%" height={24} />
      ) : (
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.value, compact && styles.valueCompact]}>
          {value}
        </Text>
      )}
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={styles.label}>{label}</Text>
    </View>
  );
}

function PrimaryButton({ label, icon, onPress }: { label: string; icon: 'plus' | 'login'; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && homeStyles.pressed]}>
      <MaterialCommunityIcons name={icon} size={20} color={Colors.surface} />
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: -76,
    padding: Spacing.lg,
    gap: 14,
    borderRadius: Radius.xl,
    backgroundColor: Colors.surface,
    ...Shadow.md,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.small },
  stats: { flexDirection: 'row', alignItems: 'stretch' },
  stat: { flex: 1, gap: 2 },
  separator: { width: 1, marginHorizontal: Spacing.md, backgroundColor: Colors.border },
  value: { color: Colors.text, fontFamily: FontFamily.bold, fontSize: FontSize.heading, lineHeight: 28 },
  valueCompact: { fontSize: FontSize.title, lineHeight: 24 },
  label: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  hint: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  guestText: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body, lineHeight: 21 },
  button: {
    height: 46,
    borderRadius: Radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
  },
  buttonText: { color: Colors.surface, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
});
