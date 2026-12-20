import { useEffect, useState } from 'react';

import { haversineKm } from '@/lib/location/distance';
import type { Coordinate } from '@/lib/location/distance';
import { showLocalNotification } from '@/lib/notifications/localNotifications';
import type { TpsDto } from '@/shared/types/tps';
import { useAppStore } from '@/store/appStore';

/** Keluar area baru dihitung setelah melewati radius + margin ini, agar tidak "kedip" karena GPS goyang. */
const EXIT_MARGIN_M = 30;
/** Satu TPS paling sering diberi notifikasi sekali per 30 menit (dibagi semua layar). */
const NOTIFY_COOLDOWN_MS = 30 * 60 * 1000;
const lastNotifiedAt = new Map<number, number>();

interface EnterEvent {
  tps: TpsDto;
  /** Penanda unik agar efek notifikasi jalan sekali per kejadian masuk. */
  seq: number;
}

/**
 * Geofencing selama aplikasi dibuka: dibandingkan setiap kali `coordinate` berubah
 * (asalnya dari watchPositionAsync di useUserLocation). Masuk radius -> banner + notifikasi lokal.
 */
export function useGeofence(coordinate: Coordinate | null, points: TpsDto[]) {
  const [insideIds, setInsideIds] = useState<ReadonlySet<number>>(new Set());
  const [checkedCoordinate, setCheckedCoordinate] = useState<Coordinate | null>(null);
  const [checkedPoints, setCheckedPoints] = useState<TpsDto[]>([]);
  const [enterEvent, setEnterEvent] = useState<EnterEvent | null>(null);
  const [dismissedId, setDismissedId] = useState<number | null>(null);
  // Preferensi (Pengaturan): aktif/nonaktif, radius pengganti.
  const enabled = useAppStore((state) => state.preferences.geofenceEnabled);
  const radiusOverride = useAppStore((state) => state.preferences.geofenceRadiusM);
  const [checkedRadius, setCheckedRadius] = useState(radiusOverride);

  // Dihitung saat render (bukan di efek) setiap kali posisi/daftar TPS berubah: pola "adjust state on prop change".
  if (coordinate !== checkedCoordinate || points !== checkedPoints || radiusOverride !== checkedRadius) {
    setCheckedRadius(radiusOverride);
    setCheckedCoordinate(coordinate);
    setCheckedPoints(points);
    if (coordinate) {
      const next = new Set<number>();
      let entered: TpsDto | null = null;
      let enteredDistance = Infinity;
      for (const point of points) {
        const distanceM = haversineKm(coordinate, point) * 1000;
        const radius = radiusOverride ?? point.geofenceRadiusM;
        const wasInside = insideIds.has(point.id);
        const inside = wasInside ? distanceM <= radius + EXIT_MARGIN_M : distanceM <= radius;
        if (!inside) continue;
        next.add(point.id);
        if (!wasInside && distanceM < enteredDistance) {
          entered = point;
          enteredDistance = distanceM;
        }
      }
      setInsideIds(next);
      if (entered) {
        setEnterEvent({ tps: entered, seq: (enterEvent?.seq ?? 0) + 1 });
        setDismissedId(null);
      }
    }
  }

  // Efek samping (notifikasi sistem) dijalankan sekali per kejadian masuk.
  useEffect(() => {
    // Dibaca saat kejadian (bukan dependency) agar mengubah preferensi tidak memicu notifikasi lama.
    const { geofenceEnabled, notify } = useAppStore.getState().preferences;
    if (!enterEvent || !geofenceEnabled || !notify.geofence) return;
    const { tps } = enterEvent;
    const now = Date.now();
    if (now - (lastNotifiedAt.get(tps.id) ?? 0) < NOTIFY_COOLDOWN_MS) return;
    lastNotifiedAt.set(tps.id, now);
    void showLocalNotification({
      title: 'Titik setor di dekatmu',
      body: `Kamu berada di area ${tps.name} — setor sekarang?`,
      // Dipakai Week 11 untuk membuka form setoran saat notifikasi ditekan.
      data: { url: `/deposits?tpsId=${tps.id}` },
    });
  }, [enterEvent]);

  // Banner tampil selama user masih di dalam area TPS yang terakhir dimasuki dan belum ditutup.
  const activeTps =
    enabled && enterEvent && insideIds.has(enterEvent.tps.id) && dismissedId !== enterEvent.tps.id ? enterEvent.tps : null;

  return { activeTps, insideIds, dismiss: () => setDismissedId(enterEvent?.tps.id ?? null) };
}
