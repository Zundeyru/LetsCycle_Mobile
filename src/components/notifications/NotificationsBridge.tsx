import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';

import { PushPermissionSheet } from '@/components/notifications/PushPermissionSheet';
import { useAuth } from '@/context/AuthContext';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { PushDevice } from '@/lib/notifications/push';
import { refreshUnreadCount, registerThisDevice, syncPushPrefs } from '@/lib/notifications/pushRegistration';
import { listenNotificationResponses, listenNotificationsReceived } from '@/lib/notifications/responses';
import { NotificationService } from '@/lib/supabase/notificationService';
import { urlFromPushData } from '@/shared/notificationRoutes';
import { useAppStore } from '@/store/appStore';
import { logger } from '@/lib/logger';

/**
 * Semua urusan notifikasi tingkat aplikasi (dipasang sekali di root layout):
 * izin + registrasi token, sinkron preferensi, buka layar saat notifikasi diketuk, badge belum dibaca.
 * Setiap listener dilepas di cleanup efeknya.
 */
export function NotificationsBridge() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const promptSeen = useAppStore((state) => state.pushPromptSeen);
  const setPromptSeen = useAppStore((state) => state.setPushPromptSeen);
  const notifyPrefs = useAppStore((state) => state.preferences.notify);
  const [askVisible, setAskVisible] = useState(false);
  const [asking, setAsking] = useState(false);

  // Setelah login: izin sudah ada -> daftar diam-diam; belum pernah ditanya -> tampilkan penjelasan dulu.
  useEffect(() => {
    if (!userId) return;
    if (!PushDevice.isSupported) {
      void registerThisDevice(); // Web: menandai status "tidak didukung" untuk ditampilkan di Pengaturan.
      return;
    }
    let active = true;
    PushDevice.permission()
      .then((permission) => {
        if (!active) return;
        if (permission.status === 'granted') void registerThisDevice();
        else if (permission.status === 'undetermined' && permission.canAskAgain && !useAppStore.getState().pushPromptSeen) {
          setAskVisible(true);
        }
      })
      .catch((error: unknown) => logger.warn('Izin notifikasi tidak dapat dibaca:', error));
    const stopTokenListener = PushDevice.onTokenChange(() => void registerThisDevice());
    return () => {
      active = false;
      stopTokenListener();
    };
  }, [userId]);

  // Preferensi kategori berubah di Pengaturan -> simpan ke server (push_tokens.prefs).
  useEffect(() => {
    if (userId) void syncPushPrefs();
  }, [userId, notifyPrefs.orders, notifyPrefs.deposits, notifyPrefs.news]);

  // Badge belum dibaca: saat login, saat notifikasi masuk (foreground), dan saat kembali dari background.
  useEffect(() => {
    if (!userId) return;
    void refreshUnreadCount();
    return listenNotificationsReceived(() => void refreshUnreadCount());
  }, [userId]);
  useRefreshOnForeground(() => {
    if (userId) void refreshUnreadCount();
  }, 0);

  // Notifikasi diketuk (background / terminated) -> buka layar tujuan. Belum login: route guard
  // membawa ke login dengan returnTo = tujuan, lalu melanjutkan setelah masuk.
  useEffect(
    () =>
      listenNotificationResponses((opened) => {
        const url = urlFromPushData(opened.data) ?? '/notifications';
        const notificationId = Number((opened.data as { notificationId?: unknown } | null)?.notificationId);
        if (Number.isInteger(notificationId) && notificationId > 0 && useAppStore.getState().pushStatus.state === 'registered') {
          void NotificationService.markRead(notificationId).then(refreshUnreadCount).catch(() => undefined);
        }
        // Beri waktu navigator root terpasang saat aplikasi baru dibuka dari notifikasi.
        setTimeout(() => router.push(url as Href), 0);
      }),
    [],
  );

  const allow = async () => {
    setAsking(true);
    try {
      await PushDevice.request();
      await registerThisDevice();
    } catch (error) {
      logger.warn('Izin notifikasi tidak dapat diminta:', error);
    } finally {
      setAsking(false);
      setPromptSeen(true);
      setAskVisible(false);
    }
  };

  return (
    <PushPermissionSheet
      visible={askVisible && !promptSeen}
      busy={asking}
      onAllow={() => void allow()}
      onLater={() => {
        setPromptSeen(true);
        setAskVisible(false);
      }}
    />
  );
}
