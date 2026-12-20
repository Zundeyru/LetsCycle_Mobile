/** Web: expo-notifications tidak mendukung web. Banner di dalam halaman tetap tampil. */
export const GEOFENCE_CHANNEL_ID = 'geofence';

export function ensureNotificationChannels(): Promise<boolean> {
  return Promise.resolve(true);
}

export async function showLocalNotification(_content: { title: string; body: string; data?: Record<string, string> }): Promise<void> {}
