import { PushDevice } from '@/lib/notifications/push';
import { NotificationService } from '@/lib/supabase/notificationService';
import { errorMessage } from '@/shared/errors';
import type { PushPrefs } from '@/shared/types/notifications';
import { useAppStore, type PushStatus } from '@/store/appStore';
import { logger } from '@/lib/logger';

export function currentPushPrefs(): PushPrefs {
  const { notify } = useAppStore.getState().preferences;
  return { orders: notify.orders, deposits: notify.deposits, news: notify.news };
}

/**
 * Task 01 Week 11: izin sudah diberikan -> ambil Expo push token -> upsert ke push_tokens
 * (RPC register_push_token; token yang sama dari akun lain berpindah ke akun ini).
 */
export async function registerThisDevice(): Promise<PushStatus> {
  const setStatus = useAppStore.getState().setPushStatus;
  if (!PushDevice.isSupported) {
    const status: PushStatus = { state: 'unsupported', reason: 'Push notification hanya tersedia di aplikasi Android/iOS.' };
    setStatus(status);
    return status;
  }
  let permission;
  try {
    permission = await PushDevice.permission();
  } catch (error) {
    logger.warn('Izin notifikasi tidak dapat dibaca:', error);
    const status: PushStatus = { state: 'error', reason: errorMessage(error, 'Izin notifikasi tidak dapat dibaca di perangkat ini.') };
    setStatus(status);
    return status;
  }
  if (permission.status !== 'granted') {
    const status: PushStatus = { state: 'denied' };
    setStatus(status);
    return status;
  }
  let token: string;
  try {
    token = await PushDevice.token();
  } catch (error) {
    const status: PushStatus = { state: 'unsupported', reason: errorMessage(error, 'Token push tidak tersedia di perangkat ini.') };
    setStatus(status);
    return status;
  }
  try {
    await NotificationService.registerToken(token, PushDevice.platform(), PushDevice.deviceName(), currentPushPrefs());
    const status: PushStatus = { state: 'registered', token };
    setStatus(status);
    return status;
  } catch (error) {
    logger.warn('Token push gagal didaftarkan:', error);
    const status: PushStatus = { state: 'error', reason: errorMessage(error, 'Perangkat belum bisa didaftarkan untuk push.') };
    setStatus(status);
    return status;
  }
}

/** Logout: hapus token perangkat ini dari push_tokens agar akun tadi tidak lagi menerima push di sini. */
export async function unregisterThisDevice(): Promise<void> {
  const status = useAppStore.getState().pushStatus;
  if (status.state !== 'registered') return;
  try {
    await NotificationService.unregisterToken(status.token);
  } catch (error) {
    logger.warn('Token push tidak terhapus:', error);
  }
}

/** Preferensi kategori di Pengaturan -> push_tokens.prefs (Edge Function memfilter berdasarkan ini). */
export async function syncPushPrefs(): Promise<void> {
  const status = useAppStore.getState().pushStatus;
  if (status.state !== 'registered') return;
  try {
    await NotificationService.setPrefs(status.token, currentPushPrefs());
  } catch (error) {
    logger.warn('Preferensi push gagal disimpan:', error);
  }
}

export async function refreshUnreadCount(): Promise<void> {
  try {
    useAppStore.getState().setUnreadCount(await NotificationService.unreadCount());
  } catch (error) {
    logger.warn('Jumlah notifikasi belum dibaca tidak terbaca:', error);
  }
}
