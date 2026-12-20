/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT CLASS
 *     2.2 FUNCTION
 */

// 1.1 IMPORT SECTION
import * as Location from 'expo-location';
import { Linking } from 'react-native';

import { routeUrl } from '@/lib/location/distance';
import type { Coordinate } from '@/lib/location/distance';
import { logger } from '@/lib/logger';

/**
 * Mode pelacakan (hemat baterai):
 * - balanced: kartu lokasi di Beranda, cukup akurat ±100 m, update jarang.
 * - high: hanya saat layar peta aktif, akurat ±10 m untuk geofence & "Posisi saya".
 */
export type TrackingMode = 'balanced' | 'high';

const WATCH_OPTIONS: Record<TrackingMode, Location.LocationOptions> = {
  balanced: { accuracy: Location.Accuracy.Balanced, distanceInterval: 50, timeInterval: 30_000 },
  high: { accuracy: Location.Accuracy.High, distanceInterval: 10, timeInterval: 5_000 },
};

// 1.2 EXPORT CLASS
/** Semua akses expo-location dan Google Maps. Tidak menyimpan state; state ada di hook. */
export class LocationService {
  // 2.2 FUNCTION
  /** Cek izin tanpa memunculkan dialog (dipakai saat layar dibuka). */
  async getPermission(): Promise<Location.LocationPermissionResponse> {
    try {
      return await Location.getForegroundPermissionsAsync();
    } catch (error) {
      throw new Error('Status izin lokasi tidak dapat dibaca.', { cause: error });
    }
  }

  /** Memunculkan dialog izin sistem. Panggil setelah user membaca penjelasan dan menekan tombol. */
  async requestPermission(): Promise<Location.LocationPermissionResponse> {
    try {
      return await Location.requestForegroundPermissionsAsync();
    } catch (error) {
      throw new Error('Izin lokasi tidak dapat diminta.', { cause: error });
    }
  }

  async getCurrentPosition(): Promise<Location.LocationObject> {
    try {
      return await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    } catch (error) {
      throw new Error('Lokasi belum bisa diambil. Pastikan GPS aktif lalu coba lagi.', { cause: error });
    }
  }

  /** Posisi akurasi tinggi sekali ambil (admin mengisi koordinat TPS di lokasi). */
  async getPrecisePosition(): Promise<Location.LocationObject> {
    try {
      return await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    } catch (error) {
      throw new Error('Lokasi belum bisa diambil. Pastikan GPS aktif lalu coba lagi.', { cause: error });
    }
  }

  /** Update posisi berkala selama app di foreground. Wajib `remove()` subscription saat selesai. */
  watchPosition(
    mode: TrackingMode,
    onUpdate: (location: Location.LocationObject) => void,
    onError: (message: string) => void,
  ): Promise<Location.LocationSubscription> {
    return Location.watchPositionAsync(WATCH_OPTIONS[mode], onUpdate, (reason) => {
      logger.warn('Pelacakan lokasi gagal:', reason);
      onError('Pelacakan lokasi terhenti. Pastikan GPS aktif.');
    });
  }

  /**
   * Koordinat -> "Jl. Ijen No. 18, Klojen, Malang". Null bila tidak tersedia
   * (reverse geocoding hanya didukung Android/iOS, dan butuh koneksi).
   */
  async getPlaceName({ latitude, longitude }: Coordinate): Promise<string | null> {
    try {
      const [address] = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (!address) return null;

      const street = address.street
        ? [address.street, address.streetNumber].filter(Boolean).join(' ')
        : address.name;
      const parts = [street, address.district, address.city ?? address.subregion].filter(
        (part): part is string => !!part,
      );
      const uniqueParts = [...new Set(parts)];
      return uniqueParts.length > 0 ? uniqueParts.join(', ') : address.region;
    } catch (error) {
      logger.warn('Nama tempat tidak tersedia:', error);
      return null;
    }
  }

  async openRoute(destination: Coordinate, origin: Coordinate | null): Promise<void> {
    try {
      await Linking.openURL(routeUrl(destination, origin));
    } catch (error) {
      throw new Error('Google Maps tidak dapat dibuka.', { cause: error });
    }
  }
}

export const locationService = new LocationService();
