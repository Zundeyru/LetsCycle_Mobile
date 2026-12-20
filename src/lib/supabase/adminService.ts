import type { AdminTpsDto, AdminUserDto, TpsInput } from '@/shared/types/admin';
import type { NewsDetailDto, NewsInput, NewsSummaryDto } from '@/shared/types/news';
import { StorageBuckets, type NewsRow, type TpsLocationRow } from '@/shared/types/supabase';
import { AdminValidator, slugify } from '@/shared/validators/adminValidator';
import { asArray } from '@/shared/errors';

import { supabase } from './client';
import { translateDatabaseError } from './errors';
import { NEWS_SUMMARY_COLUMNS, toNewsDetail, toNewsSummary } from './newsService';
import { buildImagePath, StorageService } from './storageService';

/**
 * Panel admin ringkas (sama dengan web). Keamanan TIDAK bergantung pada aplikasi: RLS is_admin() dan
 * RPC require_admin() di database menolak non-admin, dan setiap perubahan tercatat di admin_logs.
 */
export const AdminNewsService = {
  async list(signal?: AbortSignal): Promise<NewsSummaryDto[]> {
    let query = supabase.from('news').select(NEWS_SUMMARY_COLUMNS).order('created_at', { ascending: false }).limit(100);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    return asArray<Parameters<typeof toNewsSummary>[0]>(data, 'adminService').map(toNewsSummary);
  },

  async get(id: number, signal?: AbortSignal): Promise<NewsDetailDto | null> {
    let query = supabase.from('news').select('*').eq('id', id);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query.maybeSingle<NewsRow>();
    if (error) throw translateDatabaseError(error);
    return data ? toNewsDetail(data) : null;
  },

  /** Simpan berita (+ sampul opsional ke bucket news-images). Sampul lama dihapus bila diganti. */
  async save(existing: NewsDetailDto | null, input: NewsInput, cover: { uri: string } | 'remove' | null, userId: string): Promise<number> {
    const body = AdminValidator.news(input);
    let coverPath = existing?.coverPath ?? null;
    let uploaded: string | null = null;
    if (cover && cover !== 'remove') {
      uploaded = await StorageService.uploadImage(StorageBuckets.newsImages, buildImagePath(userId, 'news-'), cover.uri);
      coverPath = uploaded;
    } else if (cover === 'remove') {
      coverPath = null;
    }
    const row = { ...body, cover_path: coverPath };
    const result = existing
      ? await supabase.from('news').update(row).eq('id', existing.id).select('id').single<{ id: number }>()
      : await supabase.from('news').insert({ ...row, slug: slugify(body.title) }).select('id').single<{ id: number }>();
    if (result.error) {
      if (uploaded) await StorageService.remove(StorageBuckets.newsImages, [uploaded]).catch(() => undefined);
      throw translateDatabaseError(result.error);
    }
    if (existing?.coverPath && existing.coverPath !== coverPath) {
      await StorageService.remove(StorageBuckets.newsImages, [existing.coverPath]).catch(() => undefined);
    }
    return result.data.id;
  },

  async remove(news: NewsDetailDto): Promise<void> {
    const { error } = await supabase.from('news').delete().eq('id', news.id);
    if (error) throw translateDatabaseError(error);
    if (news.coverPath) await StorageService.remove(StorageBuckets.newsImages, [news.coverPath]).catch(() => undefined);
  },
};

export const AdminTpsService = {
  async list(signal?: AbortSignal): Promise<AdminTpsDto[]> {
    let query = supabase.from('tps_locations').select('id, name, type, address, city, is_active').order('name');
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    return asArray<Pick<TpsLocationRow, 'id' | 'name' | 'type' | 'address' | 'city' | 'is_active'>>(data, 'adminService').map((row) => ({
      id: row.id,
      name: row.name,
      type: row.type,
      address: row.address,
      city: row.city,
      isActive: row.is_active,
    }));
  },

  async get(id: number, signal?: AbortSignal): Promise<TpsInput | null> {
    let query = supabase.from('tps_locations').select('*').eq('id', id);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query.maybeSingle<TpsLocationRow>();
    if (error) throw translateDatabaseError(error);
    if (!data) return null;
    return {
      name: data.name,
      type: data.type,
      address: data.address,
      city: data.city,
      phone: data.phone ?? '',
      latitude: String(data.lat),
      longitude: String(data.lng),
      openHours: data.open_hours,
      acceptedWaste: (data.accepted_waste ?? []).join(', '),
      geofenceRadiusM: String(data.geofence_radius_m ?? 150),
      isActive: data.is_active,
    };
  },

  async save(id: number | null, input: TpsInput): Promise<void> {
    const row = AdminValidator.tps(input);
    const { error } = id ? await supabase.from('tps_locations').update(row).eq('id', id) : await supabase.from('tps_locations').insert(row);
    if (error) throw translateDatabaseError(error);
  },
};

export const AdminUserService = {
  async list(search: string, signal?: AbortSignal): Promise<AdminUserDto[]> {
    let rpc = supabase.rpc('admin_list_users', { p_search: search.trim() });
    if (signal) rpc = rpc.abortSignal(signal);
    const { data, error } = await rpc;
    if (error) throw translateDatabaseError(error);
    type Row = {
      id: string;
      email: string;
      full_name: string;
      username: string | null;
      role: string;
      status: 'active' | 'suspended';
      shop_name: string | null;
      shop_active: boolean;
      created_at: string;
    };
    return ((data ?? []) as Row[]).slice(0, 200).map((row) => ({
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      username: row.username,
      role: row.role === 'admin' ? 'admin' : 'user',
      status: row.status,
      shopName: row.shop_name,
      shopActive: row.shop_active,
      createdAt: row.created_at,
    }));
  },

  async setStatus(userId: string, status: 'active' | 'suspended', reason: string): Promise<void> {
    const { error } = await supabase.rpc('admin_set_user_status', { p_user_id: userId, p_status: status, p_reason: reason.trim() });
    if (error) throw translateDatabaseError(error);
  },
};
