import type { CreateDepositRequest, DepositDto, DepositStatus } from '@/shared/types/deposits';
import { StorageBuckets, type DepositRow, type WasteCategoryRow } from '@/shared/types/supabase';
import { asArray } from '@/shared/errors';

import { supabase } from './client';
import { translateDatabaseError } from './errors';
import { buildImagePath, StorageService } from './storageService';

type DepositWithRelations = DepositRow & {
  waste_categories: Pick<WasteCategoryRow, 'name'> | null;
  tps_locations: { name: string } | null;
};

const DEPOSIT_COLUMNS =
  'id, waste_category_id, tps_location_id, weight_kg, estimated_value, note, photo_path, status, created_at, waste_categories(name), tps_locations(name)';

/** DTO mapping: hanya kolom yang dipakai UI yang diteruskan (user_id, updated_at, dll. tidak). */
function toDepositDto(row: DepositWithRelations): DepositDto {
  return {
    id: row.id,
    categoryId: row.waste_category_id,
    categoryName: row.waste_categories?.name ?? 'Sampah',
    weightKg: Number(row.weight_kg),
    note: row.note,
    status: row.status,
    estimatedValue: row.estimated_value,
    tpsName: row.tps_locations?.name ?? null,
    hasPhoto: !!row.photo_path,
    createdAt: row.created_at,
  };
}

/**
 * Setoran sampah di tabel Supabase `deposits` (dipakai bersama web).
 * RLS memastikan user hanya membaca/mengubah setoran miliknya; estimasi nilai dihitung trigger.
 */
export const DepositService = {
  /**
   * GET per halaman (Week 13: pagination, bukan memuat semua riwayat sekaligus).
   * Mengambil pageSize + 1 baris untuk mengetahui apakah masih ada halaman berikutnya.
   */
  async page(page: number, pageSize: number, signal?: AbortSignal): Promise<{ items: DepositDto[]; hasMore: boolean }> {
    const from = page * pageSize;
    let query = supabase
      .from('deposits')
      .select(DEPOSIT_COLUMNS)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + pageSize);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    const rows = asArray<DepositWithRelations>(data, 'depositService');
    return { items: rows.slice(0, pageSize).map(toDepositDto), hasMore: rows.length > pageSize };
  },

  /** Setoran terbaru milik user (kartu "Setoran terakhir" di Beranda). */
  async latest(userId: string, signal?: AbortSignal): Promise<DepositDto | null> {
    let query = supabase
      .from('deposits')
      .select(DEPOSIT_COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    const row = asArray<DepositWithRelations>(data, 'depositService')[0];
    return row ? toDepositDto(row) : null;
  },

  /** Ringkasan kontribusi: hanya setoran berstatus `completed` yang dihitung. */
  async completedSummary(
    userId: string,
    signal?: AbortSignal,
  ): Promise<{ totalKg: number; count: number; totalValue: number }> {
    let query = supabase
      .from('deposits')
      .select('weight_kg, estimated_value')
      .eq('user_id', userId)
      .eq('status', 'completed');
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    const rows = asArray<Pick<DepositRow, 'weight_kg' | 'estimated_value'>>(data, 'depositService');
    return {
      totalKg: rows.reduce((sum, row) => sum + Number(row.weight_kg), 0),
      count: rows.length,
      totalValue: rows.reduce((sum, row) => sum + Number(row.estimated_value), 0),
    };
  },

  /**
   * POST: catat setoran baru (status awal "scheduled", user_id diisi auth.uid()).
   * Foto bukti (opsional) diunggah dulu ke folder milik user di bucket privat deposit-photos;
   * bila insert gagal, foto dihapus lagi agar tidak jadi file yatim.
   */
  async create(body: CreateDepositRequest, photo?: { userId: string; uri: string }): Promise<DepositDto> {
    const photoPath = photo
      ? await StorageService.uploadImage(StorageBuckets.depositPhotos, buildImagePath(photo.userId, 'deposit-'), photo.uri)
      : null;
    const { data, error } = await supabase
      .from('deposits')
      .insert({
        waste_category_id: body.categoryId,
        weight_kg: body.weightKg,
        tps_location_id: body.tpsLocationId ?? null,
        note: body.note ?? null,
        photo_path: photoPath,
      })
      .select(DEPOSIT_COLUMNS)
      .single();
    if (error) {
      if (photoPath) await StorageService.remove(StorageBuckets.depositPhotos, [photoPath]).catch(() => undefined);
      throw translateDatabaseError(error);
    }
    return toDepositDto(data as unknown as DepositWithRelations);
  },

  /** PATCH: ubah status (dijadwalkan <-> selesai, atau batal). */
  async setStatus(id: string, status: DepositStatus): Promise<DepositDto> {
    const { data, error } = await supabase
      .from('deposits')
      .update({ status })
      .eq('id', id)
      .select(DEPOSIT_COLUMNS)
      .single();
    if (error) throw translateDatabaseError(error);
    return toDepositDto(data as unknown as DepositWithRelations);
  },
};
