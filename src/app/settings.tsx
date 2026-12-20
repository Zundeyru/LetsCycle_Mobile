import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontFamily, FontSize, Radius, Spacing, MAX_FONT_SCALE } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { openAppSettings } from '@/lib/device/openSettings';
import { PushDevice } from '@/lib/notifications/push';
import { registerThisDevice } from '@/lib/notifications/pushRegistration';
import { NotificationService } from '@/lib/supabase/notificationService';
import { confirmAction, showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';
import { useAppStore, type Preferences, type PushStatus } from '@/store/appStore';
import { logger } from '@/lib/logger';

const RADIUS_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'Ikuti TPS', value: null },
  { label: '100 m', value: 100 },
  { label: '250 m', value: 250 },
  { label: '500 m', value: 500 },
];

const NOTIFY_OPTIONS: { key: keyof Preferences['notify']; label: string; hint: string }[] = [
  { key: 'orders', label: 'Pesanan & toko', hint: 'Status pesanan, pesanan masuk, saldo toko' },
  { key: 'deposits', label: 'Setoran', hint: 'Setoran sampah yang sudah selesai' },
  { key: 'geofence', label: 'Pengingat titik setor', hint: 'Saat kamu berada di dekat TPS/bank sampah' },
  { key: 'news', label: 'Berita', hint: 'Berita lingkungan baru dari LetCycle' },
];

function SwitchRow({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange(value: boolean): void }) {
  return (
    <View style={styles.switchRow}>
      <View style={styles.flex}>
        <Text style={styles.rowLabel}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: Colors.primary }} />
    </View>
  );
}

function Chips<T>({ options, value, onChange, label }: { options: { label: string; value: T }[]; value: T; onChange(value: T): void; label: string }) {
  return (
    <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.label}
            accessibilityRole="radio"
            aria-checked={selected}
            onPress={() => onChange(option.value)}
            style={[styles.chip, selected && styles.chipSelected]}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.chipText, selected && styles.chipTextSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function pushStatusText(status: PushStatus): string {
  switch (status.state) {
    case 'registered':
      return 'Perangkat ini terdaftar untuk push notification.';
    case 'denied':
      return 'Izin notifikasi belum diberikan.';
    case 'unsupported':
    case 'error':
      return status.reason;
    default:
      return 'Memeriksa status push...';
  }
}

/** Preferensi perangkat (AsyncStorage via store global). Bisa dipakai juga oleh tamu. */
export default function SettingsScreen() {
  const { contentMaxWidth } = useResponsive();
  const preferences = useAppStore((state) => state.preferences);
  const setPreferences = useAppStore((state) => state.setPreferences);
  const setNotifyPreference = useAppStore((state) => state.setNotifyPreference);
  const clearSavedData = useAppStore((state) => state.clearSavedData);
  const pushStatus = useAppStore((state) => state.pushStatus);
  const { user } = useAuth();
  const [testing, setTesting] = useState(false);
  const [enabling, setEnabling] = useState(false);

  const enablePush = async () => {
    setEnabling(true);
    try {
      const permission = await PushDevice.request();
      if (permission.status !== 'granted' && !permission.canAskAgain) {
        showMessage('Izin ditolak', 'Aktifkan notifikasi LetCycle di Pengaturan perangkat.');
        await openAppSettings();
      }
      await registerThisDevice();
    } catch (error) {
      logger.warn('Notifikasi tidak dapat diaktifkan:', error);
      showMessage('Notifikasi', 'Notifikasi belum bisa diaktifkan di perangkat ini.');
    } finally {
      setEnabling(false);
    }
  };

  const sendTest = async () => {
    setTesting(true);
    try {
      await NotificationService.sendTest();
      showMessage(
        'Terkirim',
        pushStatus.state === 'registered'
          ? 'Notifikasi uji dibuat. Push akan muncul dalam beberapa detik.'
          : 'Notifikasi uji tersimpan di daftar Notifikasi (perangkat ini belum terdaftar untuk push).',
      );
    } catch (error) {
      showMessage('Gagal', errorMessage(error, 'Notifikasi uji belum bisa dikirim.'));
    } finally {
      setTesting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Pengaturan" fallbackHref="/(tabs)/account" />
      <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Lokasi & pengingat setor</Text>
          <SwitchRow
            label="Pengingat saat dekat titik setor"
            hint="Banner + notifikasi saat masuk area TPS (hanya ketika aplikasi dibuka)."
            value={preferences.geofenceEnabled}
            onChange={(geofenceEnabled) => setPreferences({ geofenceEnabled })}
          />
          <Text style={styles.rowLabel}>Radius pengingat</Text>
          <Chips
            label="Radius pengingat"
            options={RADIUS_OPTIONS}
            value={preferences.geofenceRadiusM}
            onChange={(geofenceRadiusM) => setPreferences({ geofenceRadiusM })}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Notifikasi</Text>
          {user ? (
            <View style={styles.pushBox}>
              <Text style={styles.hint}>{pushStatusText(pushStatus)}</Text>
              {PushDevice.isSupported && pushStatus.state === 'denied' && (
                <Button loading={enabling} onPress={() => void enablePush()}>
                  Aktifkan Notifikasi
                </Button>
              )}
              <Button variant="light" loading={testing} onPress={() => void sendTest()}>
                Kirim Notifikasi Uji
              </Button>
            </View>
          ) : (
            <Text style={styles.hint}>Masuk untuk menerima push notification pesanan, setoran, dan berita.</Text>
          )}
          {NOTIFY_OPTIONS.map((option) => (
            <SwitchRow
              key={option.key}
              label={option.label}
              hint={option.hint}
              value={preferences.notify[option.key]}
              onChange={(value) => setNotifyPreference(option.key, value)}
            />
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Tampilan</Text>
          <Text style={styles.rowLabel}>Daftar produk Marketplace</Text>
          <Chips
            label="Tampilan Marketplace"
            options={[
              { label: 'Grid', value: 'grid' as const },
              { label: 'Daftar', value: 'list' as const },
            ]}
            value={preferences.marketplaceLayout}
            onChange={(marketplaceLayout) => setPreferences({ marketplaceLayout })}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Data tersimpan di perangkat</Text>
          <Text style={styles.hint}>
            Preferensi, draf Setoran & Tambah Produk, dan filter Marketplace disimpan di perangkat ini (AsyncStorage). Sesi login
            disimpan terpisah secara aman (SecureStore), tidak ikut terhapus di sini.
          </Text>
          <Button
            variant="light"
            onPress={async () => {
              if (!(await confirmAction('Hapus data tersimpan', 'Kembalikan preferensi ke bawaan dan hapus semua draf?', 'Hapus', true))) return;
              clearSavedData();
              showMessage('Selesai', 'Preferensi & draf dikembalikan ke bawaan.');
            }}>
            Hapus Draf & Reset Preferensi
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.section },
  card: { gap: Spacing.md, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  cardTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  switchRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  rowLabel: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  hint: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 18 },
  pushBox: { gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Colors.primaryLight },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: Spacing.lg, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  chipSelected: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  chipText: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  chipTextSelected: { color: Colors.surface },
});
