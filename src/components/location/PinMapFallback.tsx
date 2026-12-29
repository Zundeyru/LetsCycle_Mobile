import { useImperativeHandle } from 'react';
import { StyleSheet } from 'react-native';

import { MapUnavailable } from '@/components/location/MapUnavailable';
import type { PinMapProps } from '@/components/location/pinMapProps';

export const PIN_MAP_FALLBACK_MESSAGE =
  'Peta tidak bisa ditampilkan di sini. Tekan Pakai lokasi saya untuk memakai posisimu sekarang; kalau tidak, titik memakai pusat kota yang dipilih.';

/**
 * Pengganti peta pin: dipakai di web dan di APK Android tanpa kunci Google Maps. Titik diambil dari
 * "Pakai lokasi saya" atau pusat kota. Sengaja di file sendiri TANPA varian .native (lihat TpsMapFallback.tsx).
 */
export function PinMapFallback({ ref, onCenterChange, style }: PinMapProps) {
  useImperativeHandle(ref, () => ({ focusOn: (pin) => onCenterChange(pin) }), [onCenterChange]);
  return <MapUnavailable icon="map-marker-check-outline" message={PIN_MAP_FALLBACK_MESSAGE} style={[styles.fill, style]} />;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
