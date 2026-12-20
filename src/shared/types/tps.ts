import type { TpsLocationRow } from '@/shared/types/supabase';

/** Titik setor (TPS / bank sampah) dari tabel `tps_locations`, sama dengan data di web. */
export interface TpsDto {
  id: number;
  name: string;
  type: TpsLocationRow['type'];
  address: string;
  city: string;
  phone: string | null;
  latitude: number;
  longitude: number;
  openHours: string;
  acceptedWaste: string[];
  /** Radius geofence (meter) untuk notifikasi "kamu berada di area ...". */
  geofenceRadiusM: number;
}

export const TPS_TYPE_LABEL: Record<TpsDto['type'], string> = {
  tps: 'TPS',
  bank_sampah: 'Bank sampah',
};
