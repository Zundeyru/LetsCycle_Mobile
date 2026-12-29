import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminGate } from '@/components/admin/AdminGate';
import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone } from '@/constants/theme';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { openAppSettings } from '@/lib/device/openSettings';
import { PushDevice } from '@/lib/notifications/push';
import { registerThisDevice } from '@/lib/notifications/pushRegistration';
import { AdminPushService, type PushDeliveryDto } from '@/lib/supabase/adminService';
import { NotificationService } from '@/lib/supabase/notificationService';
import { showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';
import { useAppStore, type PushStatus } from '@/store/appStore';

const dateTime = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const STATUS_LABEL: Record<PushDeliveryDto['status'], string> = {
  no_tokens: 'Tidak dikirim',
  request_error: 'Ditolak Expo',
  ticket_error: 'Galat tiket',
  ticket_ok: 'Diterima Expo, menunggu receipt',
  receipt_ok: 'Diserahkan ke FCM',
  receipt_error: 'Galat receipt',
};

/** Arti kode galat & langkah perbaikan (kode dari Expo Push API, lihat dokumentasi Expo). */
const ERROR_HINT: Record<string, string> = {
  NoRegisteredDevice: 'Penerima belum punya HP terdaftar: buka APK dengan akunnya lalu izinkan notifikasi (layar Notifikasi → Izinkan).',
  CategoryDisabled: 'Penerima mematikan kategori ini di Pengaturan → Notifikasi.',
  DeviceNotRegistered: 'Aplikasi di HP itu sudah dihapus atau izinnya dicabut; token dibersihkan otomatis.',
  MismatchSenderId: 'google-services.json tidak cocok dengan kunci FCM di EAS. Samakan proyek Firebase, lalu build ulang.',
  InvalidCredentials: 'Kunci FCM V1 di EAS salah/dicabut. Unggah ulang lewat "npx eas-cli@latest credentials".',
  MessageTooBig: 'Isi notifikasi melebihi 4 KB.',
  MessageRateExceeded: 'Terlalu banyak notifikasi ke satu HP; tunggu lalu kirim lebih jarang.',
  UNAUTHORIZED: 'Enhanced push security aktif di Expo: isi secret EXPO_ACCESS_TOKEN untuk send-push.',
  TOO_MANY_REQUESTS: 'Batas Expo terlampaui; coba lagi nanti.',
};

function pushStatusText(status: PushStatus): string {
  switch (status.state) {
    case 'registered':
      return 'HP ini terdaftar untuk push.';
    case 'denied':
      return 'Izin notifikasi di HP ini belum diberikan.';
    case 'unsupported':
    case 'error':
      return status.reason;
    default:
      return 'Status HP ini belum diperiksa.';
  }
}

function Check({ ok, label, fix }: { ok: boolean; label: string; fix: string }) {
  return (
    <View style={styles.check}>
      <MaterialCommunityIcons name={ok ? 'check-circle' : 'alert-circle'} size={20} color={ok ? Colors.primary : Colors.danger} />
      <View style={styles.flex}>
        <Text style={styles.checkLabel}>{label}</Text>
        {!ok && <Text style={styles.fix}>{fix}</Text>}
      </View>
    </View>
  );
}

/** Panel Admin → Cek notifikasi: titik putus jalur push tanpa membuka database. */
export default function AdminNotificationsScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Cek notifikasi" fallbackHref="/admin" />
      <AdminGate>{() => <Health />}</AdminGate>
    </SafeAreaView>
  );
}

function Health() {
  const { contentMaxWidth } = useResponsive();
  const health = useQuery('admin-push-health', (signal) => AdminPushService.health(signal), 'Status push belum bisa dimuat.');
  const pushStatus = useAppStore((state) => state.pushStatus);
  const [busy, setBusy] = useState<'test' | 'receipts' | null>(null);

  const sendToThisPhone = async () => {
    setBusy('test');
    try {
      let status = pushStatus;
      if (PushDevice.isSupported && status.state !== 'registered') {
        const permission = await PushDevice.request();
        if (permission.status !== 'granted' && !permission.canAskAgain) {
          showMessage('Izin ditolak', 'Aktifkan notifikasi LetCycle di pengaturan HP, lalu coba lagi.');
          await openAppSettings();
          return;
        }
        status = await registerThisDevice();
      }
      await NotificationService.sendTest();
      showMessage(
        'Notifikasi uji dibuat',
        status.state === 'registered'
          ? 'Push seharusnya muncul dalam beberapa detik. Muat ulang halaman ini untuk melihat hasil kirimannya.'
          : `HP ini belum terdaftar: ${pushStatusText(status)} Notifikasi hanya tersimpan di daftar Notifikasi.`,
      );
      health.reload();
    } catch (error) {
      showMessage('Gagal', errorMessage(error, 'Notifikasi uji belum bisa dikirim.'));
    } finally {
      setBusy(null);
    }
  };

  const checkReceipts = async () => {
    setBusy('receipts');
    try {
      showMessage('Tanda terima', await AdminPushService.checkReceipts());
      setTimeout(health.reload, 4000);
    } catch (error) {
      showMessage('Gagal', errorMessage(error, 'Pengecekan belum bisa dijalankan.'));
    } finally {
      setBusy(null);
    }
  };

  if (health.status === 'loading' && !health.data) return <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />;
  if (health.status === 'error' || !health.data) {
    return (
      <View style={styles.padded}>
        <StateView status="error" message={health.error ?? 'Status push belum bisa dimuat.'} onRetry={health.retry} />
      </View>
    );
  }
  const h = health.data;

  return (
    <ScrollView
      contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]}
      refreshControl={<RefreshControl refreshing={health.status === 'loading'} onRefresh={health.reload} colors={[Colors.primary]} />}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Jalur server</Text>
        <Check ok={h.prefsColumn} label="Migrasi push (push_tokens.prefs)" fix="Jalankan migrasi 20261221000000_push_notifications.sql." />
        <Check ok={h.triggerNews} label="Trigger berita terbit" fix="Jalankan migrasi 20261228000000_push_diagnostics.sql." />
        <Check ok={h.triggerPush} label="Trigger pengirim push" fix="Jalankan migrasi 20261221000000_push_notifications.sql." />
        <Check ok={h.secretUrl && h.secretUrlMatches} label="Vault send_push_url" fix="Buat secret Vault send_push_url berisi alamat fungsi send-push." />
        <Check ok={h.secretKey} label="Vault send_push_secret" fix="Buat secret Vault send_push_secret, sama dengan SEND_PUSH_SECRET di Edge Function." />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>HP terdaftar</Text>
        <Text style={styles.big}>{h.devices}</Text>
        <Text style={styles.text}>
          {h.usersWithDevice} pengguna · Android {h.devicesAndroid} · kategori Berita aktif {h.devicesNews}
        </Text>
        {h.devices === 0 && (
          <Text style={styles.fix}>
            Belum ada HP terdaftar, jadi push tidak punya tujuan. Buka APK (bukan Expo Go), login, lalu izinkan notifikasi di layar Notifikasi.
          </Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>HP ini</Text>
        <Text style={styles.text}>{pushStatusText(pushStatus)}</Text>
        <Button loading={busy === 'test'} disabled={busy !== null} onPress={() => void sendToThisPhone()}>
          Kirim uji ke HP ini
        </Button>
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>10 kiriman terakhir</Text>
          <Button variant="light" size="md" loading={busy === 'receipts'} disabled={busy !== null} onPress={() => void checkReceipts()}>
            Cek tanda terima
          </Button>
        </View>
        <Text style={styles.caption}>
          &quot;Diterima Expo&quot; belum berarti sampai di HP. Tanda terima (receipt) bisa dicek ±15 menit setelah kirim.
        </Text>
        {h.recent.length === 0 ? (
          <Text style={styles.text}>Belum ada kiriman tercatat.</Text>
        ) : (
          h.recent.map((d) => {
            const bad = d.status === 'no_tokens' || d.status === 'request_error' || d.status.endsWith('error');
            return (
              <View key={d.id} style={styles.delivery}>
                <View style={styles.rowBetween}>
                  <Text style={styles.deliveryTitle} numberOfLines={1}>
                    {d.title ?? 'Notifikasi'} → {d.recipient}
                  </Text>
                  <Text style={[styles.badge, { backgroundColor: bad ? Tone.danger.bg : d.status === 'ticket_ok' ? Tone.warning.bg : Tone.success.bg, color: bad ? Tone.danger.fg : d.status === 'ticket_ok' ? Tone.warning.fg : Tone.success.fg }]}>
                    {STATUS_LABEL[d.status]}
                  </Text>
                </View>
                <Text style={styles.caption}>
                  {dateTime.format(new Date(d.createdAt))}
                  {d.tokenHint ? ` · HP ${d.tokenHint}` : ''}
                  {d.errorCode ? ` · ${d.errorCode}` : ''}
                </Text>
                {d.errorCode && ERROR_HINT[d.errorCode] ? <Text style={styles.fix}>{ERROR_HINT[d.errorCode]}</Text> : null}
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.sm },
  check: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  checkLabel: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  fix: { color: Tone.warning.fg, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  text: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  caption: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 17 },
  big: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.display },
  delivery: { gap: 2, paddingVertical: Spacing.sm, borderTopWidth: 1, borderTopColor: Colors.border },
  deliveryTitle: { flex: 1, color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  badge: { paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.pill, overflow: 'hidden', fontFamily: FontFamily.medium, fontSize: FontSize.caption },
});
