import type { WasteCategoryRow } from '@/shared/types/supabase';
import type { WasteCategoryDto } from '@/shared/types/wasteCategories';
import { asArray } from '@/shared/errors';

import { supabase } from './client';
import { translateDatabaseError } from './errors';

/** DTO mapping: hanya kolom yang dipakai UI (is_active, created_at tidak diteruskan). */
function toWasteCategoryDto(row: WasteCategoryRow): WasteCategoryDto {
  return { id: row.id, name: row.name, pricePerKg: row.price_per_kg, description: row.description };
}

/** Kategori sampah & harga per kg (dikelola admin di web, dibaca publik). */
export const WasteCategoryService = {
  /** `signal` membatalkan request saat layar ditutup (cleanup useEffect). */
  async list(signal?: AbortSignal): Promise<WasteCategoryDto[]> {
    let query = supabase
      .from('waste_categories')
      .select('id, name, price_per_kg, description, is_active')
      .eq('is_active', true)
      .order('id');
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    return asArray<WasteCategoryRow>(data, 'wasteCategoryService').map(toWasteCategoryDto);
  },
};
