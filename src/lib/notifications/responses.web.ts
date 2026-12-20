export type OpenedNotification = { id: string; data: unknown };

/** Web: tidak ada push native; tidak ada listener yang perlu dipasang. */
export function listenNotificationResponses(_onOpen: (opened: OpenedNotification) => void): () => void {
  return () => undefined;
}

export function listenNotificationsReceived(_onReceive: () => void): () => void {
  return () => undefined;
}
