import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { CopyField } from '@/components/marketplace/CopyField';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useQuery } from '@/hooks/useQuery';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { useResponsive } from '@/hooks/useResponsive';
import { CityService } from '@/lib/supabase/cityService';
import { OrderService } from '@/lib/supabase/orderService';
import { ShipmentService } from '@/lib/supabase/shipmentService';
import type { CityDto } from '@/shared/types/cities';
import { SHIPMENT_STATUS_LABEL } from '@/shared/types/shipments';

const dateTime = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const longDate = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** 'YYYY-MM-DD' (tanggal lokal dari database) -> Date tanpa geser zona waktu. */
function localDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export default function TrackingScreen() {
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = Number(idParam);
  const validId = Number.isInteger(id) && id > 0;
  const { user } = useAuth();
  const { contentMaxWidth } = useResponsive();

  const order = useQuery(validId && user ? `track-order-${id}` : null, (signal) => OrderService.get(id, signal), 'Gagal memuat pesanan.');
  const shipment = useQuery(validId && user ? `track-shipment-${id}` : null, (signal) => ShipmentService.forOrder(id, signal), 'Gagal memuat pengiriman.');
  const shipmentId = shipment.data?.id ?? null;
  const events = useQuery(shipmentId ? `track-events-${shipmentId}` : null, (signal) => ShipmentService.events(shipmentId ?? 0, signal), 'Gagal memuat riwayat.');
  const cities = useQuery('cities', () => CityService.list(), 'Gagal memuat kota.');
  const cityName = (code: string | null) => (code ? (cities.data ?? []).find((city: CityDto) => city.code === code)?.name ?? null : null);

  // Bertambah otomatis: Realtime (mengikuti RLS) -> muat ulang diam-diam. Cadangan: saat aplikasi kembali aktif.
  const reloadOrder = order.reload;
  const reloadShipment = shipment.reload;
  const reloadEvents = events.reload;
  useEffect(() => {
    if (!validId || !user) return;
    return ShipmentService.subscribe(id, shipmentId, () => {
      reloadShipment();
      reloadEvents();
      reloadOrder();
    });
  }, [id, validId, user, shipmentId, reloadShipment, reloadEvents, reloadOrder]);
  useRefreshOnForeground(() => {
    reloadShipment();
    reloadEvents();
  }, 0);

  const header = <ScreenHeader title="Lacak paket" fallbackHref={validId ? `/orders/${id}` : '/orders'} />;

  if (!validId || order.status === 'error' || shipment.status === 'error' || (order.status === 'success' && !order.data)) {
    return (
      <SafeAreaView style={styles.safeArea}>
        {header}
        <View style={styles.padded}>
          <StateView
            status={order.status === 'error' || shipment.status === 'error' ? 'error' : 'empty'}
            message={order.error ?? shipment.error ?? 'Pesanan tidak ditemukan.'}
            onRetry={() => {
              order.retry();
              shipment.retry();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }
  if (!order.data || shipment.status !== 'success') {
    return (
      <SafeAreaView style={styles.safeArea}>
        {header}
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
      </SafeAreaView>
    );
  }

  const data = order.data;
  const s = shipment.data;

  if (!s) {
    return (
      <SafeAreaView style={styles.safeArea}>
        {header}
        <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Paket belum dikirim</Text>
            <Text style={styles.text}>
              Pelacakan pesanan {data.code} muncul setelah penjual menandai paket siap dijemput kurir. Layar ini diperbarui otomatis.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const delivered = s.status === 'delivered';
  const origin = cityName(s.originCityCode);
  const destination = cityName(s.destinationCityCode);
  const current = cityName(s.currentCityCode);
  const list = events.data ?? [];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      {header}
      <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]}>
        <View style={styles.card}>
          <View style={[styles.statusPill, s.status === 'failed' ? styles.pillWarning : delivered ? styles.pillSuccess : styles.pillProcess]}>
            <Text
              style={[styles.statusText, s.status === 'failed' ? styles.textWarning : delivered ? styles.textSuccess : styles.textProcess]}
              accessibilityLiveRegion="polite">
              {s.kind === 'external' && !delivered ? 'Dikirim ekspedisi' : SHIPMENT_STATUS_LABEL[s.status]}
            </Text>
          </View>
          {delivered && s.deliveredAt ? (
            <Text style={styles.textStrong}>Tiba {longDate.format(new Date(s.deliveredAt))}</Text>
          ) : s.estimatedArrival ? (
            <Text style={styles.textStrong}>Perkiraan tiba: {longDate.format(localDate(s.estimatedArrival))}</Text>
          ) : null}
          {!delivered && s.estimatedArrival ? (
            <Text style={styles.caption}>Perkiraan dari zona pengiriman, bukan janji waktu tiba.</Text>
          ) : null}
          <View style={styles.divider} />
          <CopyField label="Nomor pelacakan" value={s.kind === 'external' && s.externalTracking ? s.externalTracking : s.trackingNumber} />
          <Text style={styles.text}>
            {s.kind === 'external'
              ? `Kurir: ${s.externalCourier ?? '-'} (lacak rinci di situs ekspedisi)`
              : `Kurir: ${s.courierName ?? 'belum ada kurir yang mengambil'}`}
          </Text>
          {origin || destination ? (
            <Text style={styles.text}>
              {origin ?? '?'} → {destination ?? '?'}
              {current && !delivered ? ` · sekarang di ${current}` : ''}
            </Text>
          ) : null}
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Riwayat perjalanan</Text>
            <Text style={styles.caption}>Diperbarui otomatis</Text>
          </View>
          {events.status === 'loading' && list.length === 0 ? (
            <ActivityIndicator color={Colors.primary} />
          ) : events.status === 'error' ? (
            <Text style={styles.text}>{events.error}</Text>
          ) : (
            list.map((event, index) => (
              <View key={event.id} style={styles.step}>
                <View style={styles.rail}>
                  {event.isMajor ? (
                    <MaterialCommunityIcons
                      name="check-circle"
                      size={20}
                      color={index === 0 ? Colors.primary : Colors.secondaryText}
                      accessibilityLabel="Kejadian penting"
                    />
                  ) : (
                    <View style={[styles.dot, index === 0 && styles.dotActive]} />
                  )}
                  {index < list.length - 1 && <View style={styles.line} />}
                </View>
                <View style={styles.stepBody}>
                  <Text style={[styles.eventTitle, index === 0 && styles.eventTitleActive]}>{event.title}</Text>
                  {event.description ? <Text style={styles.text}>{event.description}</Text> : null}
                  <Text style={styles.caption}>
                    {dateTime.format(new Date(event.createdAt))}
                    {cityName(event.cityCode) ? ` · ${cityName(event.cityCode)}` : ''}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg },
  card: { gap: Spacing.sm, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  cardTitle: { flexShrink: 1, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.md },
  text: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  textStrong: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  caption: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: Spacing.xs },
  statusPill: { alignSelf: 'flex-start', paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radius.pill },
  pillProcess: { backgroundColor: Tone.process.bg },
  pillSuccess: { backgroundColor: Tone.success.bg },
  pillWarning: { backgroundColor: Tone.warning.bg },
  statusText: { fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  textProcess: { color: Tone.process.fg },
  textSuccess: { color: Tone.success.fg },
  textWarning: { color: Tone.warning.fg },
  step: { flexDirection: 'row', gap: Spacing.md },
  rail: { width: 20, alignItems: 'center' },
  dot: { width: 10, height: 10, marginTop: 5, borderRadius: 5, backgroundColor: Colors.border },
  dotActive: { backgroundColor: Colors.primary },
  line: { flex: 1, width: 2, marginVertical: 2, backgroundColor: Colors.border },
  stepBody: { flex: 1, gap: 2, paddingBottom: Spacing.md },
  eventTitle: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  eventTitleActive: { color: Colors.forest, fontFamily: FontFamily.semiBold },
});
