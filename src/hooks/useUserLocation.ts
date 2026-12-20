/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.1 STATE
 *     2.2 FUNCTION
 *     2.3 RETURN
 */

// 1.1 IMPORT SECTION
import type { LocationObject } from 'expo-location';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useAppState } from '@/hooks/useAppState';
import { haversineKm } from '@/lib/location/distance';
import type { Coordinate } from '@/lib/location/distance';
import { locationService } from '@/services/LocationService';
import type { TrackingMode } from '@/services/LocationService';
import { logger } from '@/lib/logger';

/** `prompt`: izin belum pernah ditanya, tampilkan penjelasan dulu sebelum dialog sistem. */
export type LocationStatus = 'loading' | 'prompt' | 'ready' | 'denied' | 'error';

type LocationResult =
  | { status: 'ready'; location: LocationObject; placeName: string | null }
  | { status: 'prompt' }
  | { status: 'denied'; canAskAgain: boolean }
  | { status: 'error'; message: string };

/** Nama jalan baru dicari ulang bila user sudah berpindah sejauh ini (hemat kuota geocoding). */
const REGEOCODE_DISTANCE_KM = 0.1;

/**
 * `ask = false`: hanya cek izin (dipakai saat layar dibuka, tanpa dialog mendadak).
 * `ask = true`: munculkan dialog izin (setelah user menekan "Izinkan akses lokasi").
 */
async function readLocation(ask: boolean): Promise<LocationResult> {
  try {
    let permission = await locationService.getPermission();
    if (permission.status !== 'granted' && ask && permission.canAskAgain) {
      permission = await locationService.requestPermission();
    }
    if (permission.status === 'undetermined' && permission.canAskAgain) return { status: 'prompt' };
    if (permission.status !== 'granted') return { status: 'denied', canAskAgain: permission.canAskAgain };

    const location = await locationService.getCurrentPosition();
    const placeName = await locationService.getPlaceName(location.coords);
    return { status: 'ready', location, placeName };
  } catch (error) {
    // Misalnya GPS dimatikan.
    return { status: 'error', message: error instanceof Error ? error.message : 'Lokasi belum bisa diambil.' };
  }
}

// 1.2 EXPORT FUNCTION
/**
 * Posisi user. Setelah izin diberikan, posisi terus diperbarui (watchPositionAsync) HANYA selama
 * layar ini sedang dibuka dan aplikasi di foreground: subscription dihentikan saat pindah tab (blur)
 * atau aplikasi ke background, lalu dinyalakan lagi saat kembali.
 */
export function useUserLocation(mode: TrackingMode = 'balanced') {
  // 2.1 STATE
  const [location, setLocation] = useState<LocationObject | null>(null);
  const [placeName, setPlaceName] = useState<string | null>(null);
  const [status, setStatus] = useState<LocationStatus>('loading');
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [error, setError] = useState('');
  const isFocused = useIsFocused();
  const appState = useAppState();
  const lastGeocoded = useRef<Coordinate | null>(null);

  const coordinate = useMemo<Coordinate | null>(
    () => (location ? { latitude: location.coords.latitude, longitude: location.coords.longitude } : null),
    [location],
  );
  /** Radius ketidakpastian (meter) dari GPS; null bila perangkat tidak memberi nilai. */
  const accuracyM = location?.coords.accuracy ?? null;

  // 2.2 FUNCTION
  const applyResult = useCallback((result: LocationResult) => {
    setStatus(result.status);
    if (result.status === 'ready') {
      setLocation(result.location);
      setPlaceName(result.placeName);
      lastGeocoded.current = result.location.coords;
    } else if (result.status === 'denied') {
      setCanAskAgain(result.canAskAgain);
      setLocation(null);
      setPlaceName(null);
    } else if (result.status === 'error') {
      setError(result.message); // Posisi lama (bila ada) tetap dipertahankan.
    }
  }, []);

  /** Dipakai tombol "Izinkan akses lokasi", "Coba Lagi", "Perbarui", dan "Posisi saya". */
  async function refresh() {
    setStatus('loading');
    applyResult(await readLocation(true));
  }

  // Saat layar dibuka: cek izin saja, belum memunculkan dialog.
  useEffect(() => {
    let isMounted = true;
    async function loadOnOpen() {
      const result = await readLocation(false); // try/catch ada di dalam readLocation.
      if (isMounted) applyResult(result);
    }
    void loadOnOpen();
    return () => {
      isMounted = false;
    };
  }, [applyResult]);

  // Pelacakan berkala: hidup hanya bila izin ada + layar fokus + aplikasi aktif.
  const shouldWatch = status === 'ready' && isFocused && appState === 'active';
  useEffect(() => {
    if (!shouldWatch) return;
    let cancelled = false;
    let subscription: { remove(): void } | null = null;

    locationService
      .watchPosition(
        mode,
        (update) => {
          if (cancelled) return;
          setLocation(update);
          // Reverse geocoding hanya bila sudah pindah cukup jauh.
          const previous = lastGeocoded.current;
          if (previous && haversineKm(previous, update.coords) < REGEOCODE_DISTANCE_KM) return;
          lastGeocoded.current = update.coords;
          void locationService.getPlaceName(update.coords).then((name) => {
            if (!cancelled && name) setPlaceName(name);
          });
        },
        (message) => {
          if (!cancelled) setError(message);
        },
      )
      .then((created) => {
        // Bila layar sudah blur sebelum subscription siap, langsung hentikan.
        if (cancelled) created.remove();
        else subscription = created;
      })
      .catch((watchError: unknown) => logger.warn('Pelacakan lokasi tidak dapat dimulai:', watchError));

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [shouldWatch, mode]);

  // 2.3 RETURN
  return { location, coordinate, accuracyM, placeName, status, canAskAgain, error, isTracking: shouldWatch, refresh };
}
