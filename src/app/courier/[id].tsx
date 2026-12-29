import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { KeyboardAware } from '@/components/common/KeyboardAware';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { CopyField } from '@/components/marketplace/CopyField';
import { CityPicker } from '@/components/location/CityPicker';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useQuery } from '@/hooks/useQuery';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { useResponsive } from '@/hooks/useResponsive';
import { CityService } from '@/lib/supabase/cityService';
import { CourierService } from '@/lib/supabase/shipmentService';
import { confirmAction, showMessage } from '@/lib/ui/dialogs';
import { toast } from '@/lib/ui/toast';
import { errorMessage } from '@/shared/errors';
import type { CityDto } from '@/shared/types/cities';
import { SHIPMENT_STATUS_LABEL, type CourierStop, type ShipmentStatus } from '@/shared/types/shipments';

const longDate = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });

/** Buka rute di Google Maps (aplikasi bila terpasang, kalau tidak di peramban). Tanpa kunci API. */
function openRoute(stop: CourierStop) {
  if (stop.latitude === null || stop.longitude === null) return;
  void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${stop.latitude},${stop.longitude}&travelmode=driving`);
}

function callPhone(phone: string | null) {
  if (!phone) return;
  void Linking.openURL(`tel:${phone.replace(/[^0-9+]/g, '')}`);
}

function Stop({ title, icon, stop }: { title: string; icon: 'store-outline' | 'home-outline'; stop: CourierStop }) {
  return (
    <View style={styles.card}>
      <View style={styles.stopHead}>
        <MaterialCommunityIcons name={icon} size={20} color={Colors.primary} />
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      <Text style={styles.textStrong}>{stop.name}</Text>
      <Text style={styles.text}>{[stop.address, stop.city].filter(Boolean).join(', ') || 'Alamat belum diisi.'}</Text>
      {!stop.exact && <Text style={styles.warning}>Titik peta belum dipasang: rute menuju pusat kota. Hubungi lewat telepon.</Text>}
      <View style={styles.actions}>
        <Button variant="light" disabled={stop.latitude === null} onPress={() => openRoute(stop)} style={styles.flex}>
          Buka Rute
        </Button>
        <Button variant="light" disabled={!stop.phone} onPress={() => callPhone(stop.phone)} style={styles.flex}>
          {stop.phone ? 'Telepon' : 'Tanpa nomor'}
        </Button>
      </View>
    </View>
  );
}

export default function CourierTaskScreen() {
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = Number(idParam);
  const validId = Number.isInteger(id) && id > 0;
  const { user } = useAuth();
  const { contentMaxWidth } = useResponsive();

  const task = useQuery(validId && user ? `courier-task-${id}` : null, (signal) => CourierService.task(id, signal), 'Gagal memuat tugas.');
  const cities = useQuery('cities', () => CityService.list(), 'Gagal memuat kota.');
  const cityName = (code: string | null) => (code ? (cities.data ?? []).find((city: CityDto) => city.code === code)?.name ?? null : null);
  const [busy, setBusy] = useState<string | null>(null);
  const [transitCity, setTransitCity] = useState<CityDto | null>(null);
  const [failNote, setFailNote] = useState<string | null>(null);

  // Tugas diambil kurir lain / status berubah -> muat ulang.
  const reload = task.reload;
  useEffect(() => {
    if (!validId) return;
    return CourierService.subscribe(reload);
  }, [validId, reload]);
  useRefreshOnForeground(reload, 0);

  const run = async (key: string, action: () => Promise<void>, success: string) => {
    setBusy(key);
    try {
      await action();
      toast.success(success);
      reload();
      return true;
    } catch (error) {
      showMessage('Gagal', errorMessage(error, 'Coba lagi beberapa saat lagi.'));
      reload();
      return false;
    } finally {
      setBusy(null);
    }
  };
  const step = (status: ShipmentStatus, success: string, city: string | null = null, note: string | null = null) =>
    run(status, () => CourierService.update(id, status, city, note), success);

  const header = <ScreenHeader title="Tugas kurir" fallbackHref="/courier" />;

  if (!validId || task.status === 'error') {
    return (
      <SafeAreaView style={styles.safeArea}>
        {header}
        <View style={styles.padded}>
          <StateView status={task.status === 'error' ? 'error' : 'empty'} message={task.error ?? 'Tugas tidak ditemukan.'} onRetry={task.retry} />
        </View>
      </SafeAreaView>
    );
  }
  if (!task.data) {
    return (
      <SafeAreaView style={styles.safeArea}>
        {header}
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
      </SafeAreaView>
    );
  }

  const t = task.data;
  const origin = cityName(t.originCityCode) ?? '?';
  const destination = cityName(t.destinationCityCode) ?? '?';
  const canTransit = t.mine && (t.status === 'picked_up' || t.status === 'in_transit');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAware>
        {header}
        <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <View style={[styles.statusPill, t.status === 'delivered' ? styles.pillSuccess : t.status === 'failed' ? styles.pillWarning : styles.pillProcess]}>
              <Text style={[styles.statusText, t.status === 'delivered' ? styles.textSuccess : t.status === 'failed' ? styles.textWarning : styles.textProcess]}>
                {SHIPMENT_STATUS_LABEL[t.status]}
              </Text>
            </View>
            <CopyField label="Nomor pelacakan" value={t.trackingNumber} />
            <Text style={styles.textStrong}>
              {origin} → {destination}
            </Text>
            <Text style={styles.text}>
              {t.distanceKm !== null ? `± ${t.distanceKm.toLocaleString('id-ID')} km garis lurus · ` : ''}
              {t.itemCount} barang{t.billableWeightKg ? ` · ${t.billableWeightKg} kg` : ''}
              {cityName(t.currentCityCode) && t.mine ? ` · posisi: ${cityName(t.currentCityCode)}` : ''}
            </Text>
            {t.estimatedArrival ? <Text style={styles.text}>Perkiraan tiba: {longDate.format(new Date(`${t.estimatedArrival}T00:00:00`))}</Text> : null}
            {!t.mine && <Text style={styles.text}>Nama, nomor HP, dan alamat lengkap terlihat setelah kamu mengambil tugas ini.</Text>}
          </View>

          {t.mine && t.pickup && <Stop title="Jemput di penjual" icon="store-outline" stop={t.pickup} />}
          {t.mine && t.dropoff && <Stop title="Antar ke penerima" icon="home-outline" stop={t.dropoff} />}
          {t.mine && t.items.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Isi paket</Text>
              {t.items.map((item, index) => (
                <Text key={`${item.name}-${index}`} style={styles.text}>
                  {item.qty} × {item.name}
                </Text>
              ))}
            </View>
          )}

          {canTransit && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Catat kota transit</Text>
              <CityPicker label="Kota yang baru dicapai" value={transitCity?.code ?? null} onChange={setTransitCity} />
              <Button
                variant="light"
                disabled={!transitCity || busy !== null}
                loading={busy === 'in_transit'}
                onPress={async () => {
                  if (!transitCity) return;
                  if (await step('in_transit', `Tercatat tiba di ${transitCity.name}.`, transitCity.code)) setTransitCity(null);
                }}>
                Tiba di Kota Ini
              </Button>
            </View>
          )}

          {failNote !== null && (
            <View style={styles.card}>
              <Input label="Alasan pengantaran gagal" value={failNote} onChangeText={setFailNote} placeholder="mis. Rumah kosong, penerima tidak bisa dihubungi" maxLength={300} />
              <View style={styles.actions}>
                <Button variant="light" disabled={busy !== null} onPress={() => setFailNote(null)} style={styles.flex}>
                  Batal
                </Button>
                <Button
                  variant="danger"
                  loading={busy === 'failed'}
                  disabled={busy !== null || failNote.trim().length < 3}
                  style={styles.flex}
                  onPress={async () => {
                    if (await step('failed', 'Pengantaran gagal dicatat. Pembeli diberi tahu.', null, failNote)) setFailNote(null);
                  }}>
                  Catat Gagal
                </Button>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Satu tombol besar untuk langkah berikutnya. Database tetap menjaga urutan status. */}
        <View style={[styles.footer, { maxWidth: contentMaxWidth }]}>
          {!t.mine && t.status === 'ready' && (
            <Button
              size="lg"
              loading={busy === 'claim'}
              style={styles.flex}
              onPress={() => void run('claim', () => CourierService.claim(id), 'Tugas jadi milikmu. Jemput paket di penjual.')}>
              Ambil Tugas
            </Button>
          )}
          {t.mine && t.status === 'assigned' && (
            <>
              <Button
                variant="light"
                disabled={busy !== null}
                onPress={async () => {
                  if (await confirmAction('Lepas tugas', 'Tugas kembali tersedia untuk kurir lain.', 'Lepas', true)) {
                    await run('release', () => CourierService.release(id), 'Tugas dilepas.');
                  }
                }}>
                Lepas
              </Button>
              <Button size="lg" loading={busy === 'picked_up'} disabled={busy !== null} style={styles.flex} onPress={() => void step('picked_up', 'Paket dijemput. Pembeli diberi tahu.')}>
                Paket Sudah Dijemput
              </Button>
            </>
          )}
          {canTransit && (
            <Button size="lg" loading={busy === 'out_for_delivery'} disabled={busy !== null} style={styles.flex} onPress={() => void step('out_for_delivery', 'Status: sedang diantar.')}>
              Mulai Antar ke Penerima
            </Button>
          )}
          {t.mine && t.status === 'out_for_delivery' && failNote === null && (
            <>
              <Button variant="light" disabled={busy !== null} onPress={() => setFailNote('')}>
                Gagal
              </Button>
              <Button
                size="lg"
                loading={busy === 'delivered'}
                disabled={busy !== null}
                style={styles.flex}
                onPress={async () => {
                  if (await confirmAction('Paket terkirim', 'Pastikan paket sudah diserahkan di alamat tujuan.', 'Sudah Terkirim')) {
                    await step('delivered', 'Paket terkirim. Terima kasih!');
                  }
                }}>
                Paket Terkirim
              </Button>
            </>
          )}
          {t.mine && t.status === 'failed' && (
            <Button size="lg" loading={busy === 'out_for_delivery'} disabled={busy !== null} style={styles.flex} onPress={() => void step('out_for_delivery', 'Status: diantar ulang.')}>
              Antar Ulang
            </Button>
          )}
          {t.status === 'delivered' && <Text style={[styles.done, styles.flex]}>✓ Tugas selesai</Text>}
        </View>
      </KeyboardAware>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  flex: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg },
  card: { gap: Spacing.sm, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  cardTitle: { flexShrink: 1, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  stopHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  text: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  textStrong: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  warning: { color: Tone.warning.fg, fontFamily: FontFamily.medium, fontSize: FontSize.small, lineHeight: 19 },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  statusPill: { alignSelf: 'flex-start', paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radius.pill },
  pillProcess: { backgroundColor: Tone.process.bg },
  pillSuccess: { backgroundColor: Tone.success.bg },
  pillWarning: { backgroundColor: Tone.warning.bg },
  statusText: { fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  textProcess: { color: Tone.process.fg },
  textSuccess: { color: Tone.success.fg },
  textWarning: { color: Tone.warning.fg },
  done: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.body, textAlign: 'center', paddingVertical: Spacing.md },
  footer: {
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background,
  },
});
