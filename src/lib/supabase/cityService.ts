import { asArray } from '@/shared/errors';
import type { CityDto } from '@/shared/types/cities';

import { supabase } from './client';
import { translateDatabaseError } from './errors';

interface CityRow {
  code: string;
  name: string;
  province: string;
  lat: number;
  lng: number;
}

let cache: Promise<CityDto[]> | null = null;

/** Daftar kota tidak berubah selama aplikasi berjalan: diambil sekali lalu disimpan di memori. */
export const CityService = {
  list(): Promise<CityDto[]> {
    cache ??= (async () => {
      const { data, error } = await supabase.from('cities').select('code, name, province, lat, lng').order('province').order('name');
      if (error) throw translateDatabaseError(error);
      return asArray<CityRow>(data, 'cityService').map((row) => ({
        code: row.code,
        name: row.name,
        province: row.province,
        latitude: Number(row.lat),
        longitude: Number(row.lng),
      }));
    })().catch((error: unknown) => {
      cache = null; // Gagal (mis. offline): boleh dicoba lagi.
      throw error;
    });
    return cache;
  },

  async byCode(code: string | null): Promise<CityDto | null> {
    if (!code) return null;
    return (await this.list()).find((city) => city.code === code) ?? null;
  },
};
