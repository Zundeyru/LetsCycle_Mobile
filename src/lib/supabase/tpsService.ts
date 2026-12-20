import type { TpsLocationRow } from '@/shared/types/supabase';
import type { TpsDto } from '@/shared/types/tps';
import { asArray } from '@/shared/errors';

import { supabase } from './client';
import { translateDatabaseError } from './errors';

const TPS_COLUMNS = 'id, name, type, address, city, phone, lat, lng, open_hours, accepted_waste, geofence_radius_m';

type TpsColumns = Pick<
  TpsLocationRow,
  'id' | 'name' | 'type' | 'address' | 'city' | 'phone' | 'lat' | 'lng' | 'open_hours' | 'accepted_waste' | 'geofence_radius_m'
>;

/** DTO mapping: lat/lng -> latitude/longitude agar cocok dengan expo-location & react-native-maps. */
function toTpsDto(row: TpsColumns): TpsDto {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    address: row.address,
    city: row.city,
    phone: row.phone,
    // PostgREST mengirim kolom numeric sebagai angka atau string; paksa ke number.
    latitude: Number(row.lat),
    longitude: Number(row.lng),
    openHours: row.open_hours,
    acceptedWaste: row.accepted_waste ?? [],
    geofenceRadiusM: row.geofence_radius_m ?? 150,
  };
}

/** Lokasi TPS & bank sampah aktif (dikelola admin, dibaca publik lewat RLS). */
export const TpsService = {
  async list(signal?: AbortSignal): Promise<TpsDto[]> {
    let query = supabase.from('tps_locations').select(TPS_COLUMNS).eq('is_active', true).order('name');
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    return asArray<TpsColumns>(data, 'tpsService')
      .map(toTpsDto)
      .filter((tps) => Number.isFinite(tps.latitude) && Number.isFinite(tps.longitude));
  },
};
