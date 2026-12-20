import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

/** Channel Android. Push dari server memakai channelId sesuai kategori (Edge Function send-push). */
export const NotificationChannels = {
  orders: { id: 'pesanan', name: 'Pesanan & toko', description: 'Status pesanan, pesanan masuk, dan saldo toko.' },
  deposits: { id: 'setoran', name: 'Setoran sampah', description: 'Setoran yang sudah selesai diproses.' },
  news: { id: 'berita', name: 'Berita', description: 'Berita lingkungan terbaru dari LetCycle.' },
  geofence: { id: 'geofence', name: 'Pengingat titik setor', description: 'Saat kamu berada di dekat TPS atau bank sampah.' },
} as const;
export const GEOFENCE_CHANNEL_ID = NotificationChannels.geofence.id;

// Foreground: notifikasi tetap tampil sebagai banner walau aplikasi sedang dibuka.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let channelsReady: Promise<unknown> | null = null;

/** Android 13+: dialog izin baru muncul setelah minimal satu channel dibuat, jadi buat channel dulu. */
export function ensureNotificationChannels(): Promise<unknown> {
  if (Platform.OS !== 'android') return Promise.resolve();
  channelsReady ??= Promise.all(
    Object.values(NotificationChannels).map((channel) =>
      Notifications.setNotificationChannelAsync(channel.id, {
        name: channel.name,
        description: channel.description,
        importance: AndroidImportance.HIGH,
      }),
    ),
  );
  return channelsReady;
}

async function hasPermission(): Promise<boolean> {
  await ensureNotificationChannels();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

/**
 * Notifikasi lokal langsung (trigger: null). Tidak melempar error: bila izin ditolak,
 * banner di dalam aplikasi tetap menjadi pengingat utama.
 */
export async function showLocalNotification(content: { title: string; body: string; data?: Record<string, string> }): Promise<void> {
  try {
    if (!(await hasPermission())) return;
    await Notifications.scheduleNotificationAsync({
      content: { ...content, ...(Platform.OS === 'android' ? { channelId: GEOFENCE_CHANNEL_ID } : {}) },
      trigger: null,
    });
  } catch (error) {
    console.warn('Notifikasi lokal gagal ditampilkan:', error);
  }
}
