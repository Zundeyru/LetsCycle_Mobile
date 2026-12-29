import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { ensureNotificationChannels } from '@/lib/notifications/localNotifications';
import { logger } from '@/lib/logger';
import { AuthError } from '@/shared/errors';

const PUSH_UNAVAILABLE = 'Notifikasi tidak tersedia di versi aplikasi ini.';

export type PushPermission = { status: 'granted' | 'denied' | 'undetermined'; canAskAgain: boolean };

/** projectId EAS wajib untuk Expo push token (diisi `npx eas-cli@latest init` ke app.json). */
function projectId(): string | null {
  const fromConfig = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  return fromConfig ?? Constants.easConfig?.projectId ?? null;
}

/**
 * Expo Go Android (SDK 53+) tidak punya push jarak jauh: addPushTokenListener & getDevicePushTokenAsync
 * langsung MELEMPAR error (layar merah). Di sana fungsi push dilewati; notifikasi lokal (geofence) tetap jalan.
 * Push sungguhan diuji lewat development build (`eas build --profile development`).
 */
const remotePushBlocked = Platform.OS === 'android' && isRunningInExpoGo();

export const PushDevice = {
  isSupported: true,

  async permission(): Promise<PushPermission> {
    await ensureNotificationChannels();
    const result = await Notifications.getPermissionsAsync();
    return { status: result.status, canAskAgain: result.canAskAgain };
  },

  /** Munculkan dialog izin sistem (setelah penjelasan di aplikasi). */
  async request(): Promise<PushPermission> {
    await ensureNotificationChannels();
    const result = await Notifications.requestPermissionsAsync();
    return { status: result.status, canAskAgain: result.canAskAgain };
  },

  /** Expo push token perangkat ini. Melempar AuthError berbahasa Indonesia bila tidak didukung. */
  async token(): Promise<string> {
    if (remotePushBlocked) {
      logger.info('Push dilewati: Expo Go Android tidak mendukung push jarak jauh; uji lewat development build/APK.');
      throw new AuthError(PUSH_UNAVAILABLE, 'VALIDATION');
    }
    if (!Device.isDevice) throw new AuthError('Notifikasi hanya bisa diterima di HP sungguhan.', 'VALIDATION');
    const id = projectId();
    if (!id) {
      logger.warn('Push: projectId EAS belum diatur (npx eas-cli@latest init, lalu build ulang).');
      throw new AuthError(PUSH_UNAVAILABLE, 'VALIDATION');
    }
    try {
      return (await Notifications.getExpoPushTokenAsync({ projectId: id })).data;
    } catch (error) {
      logger.warn('Push: getExpoPushTokenAsync gagal (Expo Go / FCM belum dikonfigurasi?):', error);
      throw new AuthError('Notifikasi belum bisa diaktifkan di perangkat ini. Coba lagi nanti.', 'VALIDATION', { cause: error });
    }
  },

  platform(): 'ios' | 'android' {
    return Platform.OS === 'ios' ? 'ios' : 'android';
  },

  deviceName(): string | null {
    return Device.deviceName ?? Device.modelName ?? null;
  },

  /** Token bisa berubah (mis. data aplikasi dihapus); daftarkan ulang bila itu terjadi. */
  onTokenChange(listener: () => void) {
    if (remotePushBlocked) return () => undefined;
    const subscription = Notifications.addPushTokenListener(() => listener());
    return () => subscription.remove();
  },
};
