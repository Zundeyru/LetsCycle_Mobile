import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { LIST_PERFORMANCE } from '@/constants/listPerformance';
import { Colors, FontFamily, FontSize, MAX_FONT_SCALE, Radius, Spacing, Tone } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useQuery } from '@/hooks/useQuery';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { CityService } from '@/lib/supabase/cityService';
import { CourierService } from '@/lib/supabase/shipmentService';
import type { CityDto } from '@/shared/types/cities';
import { SHIPMENT_STATUS_LABEL, type ShipmentDto } from '@/shared/types/shipments';

type Scope = 'available' | 'mine';
const TABS: { key: Scope; label: string }[] = [
  { key: 'available', label: 'Tersedia' },
  { key: 'mine', label: 'Tugas saya' },
];
const dateTime = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function CourierScreen() {
  const { user } = useAuth();
  const { contentMaxWidth } = useResponsive();
  const [scope, setScope] = useState<Scope>('available');

  const active = useQuery(user ? `courier-active-${user.id}` : null, (signal) => CourierService.isActive(signal), 'Gagal memeriksa akun kurir.');
  const tasks = useQuery(active.data ? `courier-tasks-${scope}` : null, (signal) => CourierService.tasks(scope, signal), 'Gagal memuat tugas.');
  const cities = useQuery('cities', () => CityService.list(), 'Gagal memuat kota.');
  const cityName = (code: string | null) => (code ? (cities.data ?? []).find((city: CityDto) => city.code === code)?.name ?? '?' : '?');

  // Tugas baru / diambil kurir lain -> daftar berubah sendiri (Realtime mengikuti RLS).
  const reload = tasks.reload;
  useEffect(() => {
    if (!active.data) return;
    return CourierService.subscribe(reload);
  }, [active.data, reload]);
  useReloadOnRefocus(reload);
  useRefreshOnForeground(reload, 0);

  const header = <ScreenHeader title="Mode Kurir" fallbackHref="/(tabs)/account" />;

  if (active.status === 'error' || (active.status === 'success' && !active.data)) {
    return (
      <SafeAreaView style={styles.safeArea}>
        {header}
        <View style={styles.padded}>
          <StateView
            status={active.status === 'error' ? 'error' : 'empty'}
            message={active.status === 'error' ? active.error : 'Akun kamu bukan kurir aktif LetCycle. Hubungi admin untuk didaftarkan sebagai kurir.'}
            onRetry={active.retry}
          />
        </View>
      </SafeAreaView>
    );
  }

  const renderTask = ({ item }: { item: ShipmentDto }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Tugas ${item.trackingNumber}, ${cityName(item.originCityCode)} ke ${cityName(item.destinationCityCode)}. Buka detail`}
      onPress={() => router.push({ pathname: '/courier/[id]', params: { id: String(item.id) } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.rowBetween}>
        <Text style={styles.tracking}>{item.trackingNumber}</Text>
        <View style={[styles.chip, item.status === 'delivered' ? styles.chipDone : item.status === 'failed' ? styles.chipWarn : styles.chipProcess]}>
          <Text style={[styles.chipText, item.status === 'delivered' ? styles.chipDoneText : item.status === 'failed' ? styles.chipWarnText : styles.chipProcessText]}>
            {SHIPMENT_STATUS_LABEL[item.status]}
          </Text>
        </View>
      </View>
      <View style={styles.route}>
        <MaterialCommunityIcons name="store-outline" size={18} color={Colors.primary} />
        <Text style={styles.routeText}>{cityName(item.originCityCode)}</Text>
        <MaterialCommunityIcons name="arrow-right" size={16} color={Colors.secondaryText} />
        <MaterialCommunityIcons name="home-outline" size={18} color={Colors.primary} />
        <Text style={styles.routeText}>{cityName(item.destinationCityCode)}</Text>
      </View>
      <Text style={styles.meta}>
        {item.distanceKm !== null ? `± ${item.distanceKm.toLocaleString('id-ID')} km garis lurus · ` : ''}
        {item.itemCount} barang{item.billableWeightKg ? ` · ${item.billableWeightKg} kg` : ''} · siap {dateTime.format(new Date(item.readyAt))}
      </Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {header}
      <View style={[styles.container, { maxWidth: contentMaxWidth }]}>
        <View style={styles.tabs}>
          {TABS.map((item) => {
            const selected = item.key === scope;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                aria-selected={selected}
                onPress={() => setScope(item.key)}
                style={[styles.tab, selected && styles.tabSelected]}>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.tabText, selected && styles.tabTextSelected]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {active.status === 'loading' || tasks.status === 'loading' ? (
          <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
        ) : tasks.status === 'error' ? (
          <View style={styles.padded}>
            <StateView status="error" message={tasks.error} onRetry={tasks.retry} />
          </View>
        ) : (
          <FlatList
            {...LIST_PERFORMANCE}
            data={tasks.data ?? []}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderTask}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {scope === 'available'
                  ? 'Belum ada paket yang siap dijemput. Daftar ini bertambah otomatis saat penjual menandai paket siap.'
                  : 'Kamu belum mengambil tugas. Pilih paket di tab Tersedia.'}
              </Text>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1, width: '100%', alignSelf: 'center' },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  tabs: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  tab: { minHeight: 40, justifyContent: 'center', paddingHorizontal: Spacing.lg, borderRadius: Radius.pill, backgroundColor: Colors.surface },
  tabSelected: { backgroundColor: Colors.forest },
  tabText: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  tabTextSelected: { color: Colors.surface },
  list: { gap: Spacing.md, padding: Spacing.lg, paddingBottom: Spacing.section },
  card: { gap: Spacing.sm, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  pressed: { opacity: 0.85 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.sm },
  tracking: { flexShrink: 1, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  chip: { paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.pill },
  chipProcess: { backgroundColor: Tone.process.bg },
  chipDone: { backgroundColor: Tone.success.bg },
  chipWarn: { backgroundColor: Tone.warning.bg },
  chipText: { fontFamily: FontFamily.medium, fontSize: FontSize.caption },
  chipProcessText: { color: Tone.process.fg },
  chipDoneText: { color: Tone.success.fg },
  chipWarnText: { color: Tone.warning.fg },
  route: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.xs },
  routeText: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  meta: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  empty: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19, textAlign: 'center', padding: Spacing.xl },
});
