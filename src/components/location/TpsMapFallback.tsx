import { useImperativeHandle } from 'react';

import { MapUnavailable } from '@/components/location/MapUnavailable';
import type { TpsMapProps } from '@/components/location/tpsMapProps';

/**
 * Pengganti peta TPS: di web (react-native-maps tidak mendukung web) dan di APK Android tanpa kunci Google Maps.
 * Sengaja di file sendiri TANPA varian .native: impor "@/components/location/TpsMap" dari TpsMap.native.tsx
 * terbaca sebagai dirinya sendiri di Android/iOS (hasilnya undefined -> "Element type is invalid").
 */
export function TpsMapFallback({ ref, style }: TpsMapProps) {
  // Layar Lokasi memanggil focusOn saat TPS dipilih; tanpa peta tidak ada yang perlu digeser.
  useImperativeHandle(ref, () => ({ focusOn: () => undefined }), []);
  return <MapUnavailable message="Peta tidak bisa ditampilkan di sini. Pilih TPS dari daftar di bawah, lalu tekan Rute untuk membuka petunjuk arah di Google Maps." style={style} />;
}
