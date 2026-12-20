import * as Notifications from 'expo-notifications';

/** Payload notifikasi yang diketuk: { url, notificationId } dari Edge Function / notifikasi lokal. */
export type OpenedNotification = { id: string; data: unknown };

const toOpened = (response: Notifications.NotificationResponse): OpenedNotification => ({
  id: response.notification.request.identifier,
  data: response.notification.request.content.data,
});

/**
 * Task 03: background -> listener respons; terminated -> respons terakhir saat app dibuka.
 * Mengembalikan fungsi cleanup (listener dilepas saat tidak dipakai).
 */
export function listenNotificationResponses(onOpen: (opened: OpenedNotification) => void): () => void {
  const handled = new Set<string>();
  const handle = (response: Notifications.NotificationResponse | null) => {
    if (!response) return;
    const opened = toOpened(response);
    if (handled.has(opened.id)) return; // Saat cold start keduanya bisa terpanggil.
    handled.add(opened.id);
    onOpen(opened);
    Notifications.clearLastNotificationResponse();
  };
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  void Notifications.getLastNotificationResponseAsync().then(handle).catch(() => undefined);
  return () => subscription.remove();
}

/** Foreground: notifikasi masuk saat aplikasi dibuka (banner tampil lewat setNotificationHandler). */
export function listenNotificationsReceived(onReceive: () => void): () => void {
  const subscription = Notifications.addNotificationReceivedListener(() => onReceive());
  return () => subscription.remove();
}
