import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { logger } from '@/lib/logger';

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

let channelsReady: Promise<boolean> | null = null;
/** ID channel yang benar-benar berhasil dibuat di perangkat ini. */
const createdChannels = new Set<string>();

/**
 * Android 13+: dialog izin baru muncul setelah minimal satu channel dibuat, jadi buat channel dulu.
 * TIDAK PERNAH melempar error: di Expo Go Android, pembuatan channel bisa ditolak native
 * (NullPointerException di pengelola channel milik Expo Go). Aplikasi tetap jalan dengan channel
 * bawaan sistem; hasilnya `true` bila semua channel berhasil dibuat.
 */
export function ensureNotificationChannels(): Promise<boolean> {
  if (Platform.OS !== 'android') return Promise.resolve(true);
  channelsReady ??= Promise.allSettled(
    Object.values(NotificationChannels).map(async (channel) => {
      await Notifications.setNotificationChannelAsync(channel.id, {
        name: channel.name,
        description: channel.description,
        importance: AndroidImportance.HIGH,
      });
      createdChannels.add(channel.id);
    }),
  ).then((results) => {
    const failed = results.filter((result) => result.status === 'rejected');
    if (failed.length) {
      logger.warn(
        `Channel notifikasi Android tidak dapat dibuat (${failed.length} dari ${results.length}); memakai channel bawaan.`,
        (failed[0] as PromiseRejectedResult).reason,
      );
    }
    return failed.length === 0;
  });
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
      // channelId hanya dipakai bila channel-nya berhasil dibuat; bila tidak, Android memakai channel bawaan.
      content: { ...content, ...(createdChannels.has(GEOFENCE_CHANNEL_ID) ? { channelId: GEOFENCE_CHANNEL_ID } : {}) },
      trigger: null,
    });
  } catch (error) {
    logger.warn('Notifikasi lokal gagal ditampilkan:', error);
  }
}
