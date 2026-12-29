import type { PinDto } from '@/shared/types/cities';

import { supabase } from './client';
import { translateDatabaseError } from './errors';

export interface ShopLocationDto {
  cityCode: string;
  pin: PinDto | null;
  address: string | null;
}

/**
 * Lokasi toko (tabel shop_locations): hanya pemilik & admin yang bisa membaca (bisa jadi alamat rumah).
 * Pembeli hanya melihat nama kota (profiles.shop_city, disinkronkan trigger database).
 */
export const ShopLocationService = {
  async get(userId: string, signal?: AbortSignal): Promise<ShopLocationDto | null> {
    let query = supabase.from('shop_locations').select('city_code, lat, lng, address').eq('user_id', userId);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query.maybeSingle<{ city_code: string; lat: number | null; lng: number | null; address: string | null }>();
    if (error) throw translateDatabaseError(error);
    if (!data) return null;
    return {
      cityCode: data.city_code,
      pin: data.lat !== null && data.lng !== null ? { latitude: Number(data.lat), longitude: Number(data.lng) } : null,
      address: data.address,
    };
  },

  /**
   * Simpan: update dulu, insert bila belum ada. (Upsert tidak dipakai: ON CONFLICT DO UPDATE ikut menulis
   * user_id, sedangkan hak update kolom itu sengaja tidak diberikan.)
   */
  async save(userId: string, location: ShopLocationDto): Promise<void> {
    const values = {
      city_code: location.cityCode,
      lat: location.pin?.latitude ?? null,
      lng: location.pin?.longitude ?? null,
      address: location.address?.trim() || null,
    };
    const updated = await supabase.from('shop_locations').update(values).eq('user_id', userId).select('user_id');
    if (updated.error) throw translateDatabaseError(updated.error);
    if ((updated.data ?? []).length > 0) return;
    const { error } = await supabase.from('shop_locations').insert({ user_id: userId, ...values });
    if (error) throw translateDatabaseError(error);
  },
};
