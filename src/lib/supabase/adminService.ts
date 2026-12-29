import type { AdminTpsDto, AdminUserDto, TpsInput } from '@/shared/types/admin';
import type { NewsDetailDto, NewsInput, NewsSummaryDto } from '@/shared/types/news';
import type { AdminWithdrawalDto, WithdrawalStatus } from '@/shared/types/shop';
import type { AdminCourierDto } from '@/shared/types/shipments';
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

/** Admin → Kurir: cari pengguna lalu aktifkan/nonaktifkan sebagai kurir internal LetCycle. */
export const AdminCourierService = {
  async list(search: string, signal?: AbortSignal): Promise<AdminCourierDto[]> {
    let rpc = supabase.rpc('admin_list_couriers', { p_search: search.trim() });
    if (signal) rpc = rpc.abortSignal(signal);
    const { data, error } = await rpc;
    if (error) throw translateDatabaseError(error);
    type Row = { id: string; email: string; full_name: string; status: 'active' | 'suspended'; is_courier: boolean; is_active: boolean; tasks_done: number | string };
    return asArray<Row>(data, 'adminCourierService').map((row) => ({
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      status: row.status,
      isCourier: row.is_courier,
      isActive: row.is_active,
      tasksDone: Number(row.tasks_done),
    }));
  },

  async setActive(userId: string, active: boolean): Promise<void> {
    const { error } = await supabase.rpc('admin_set_courier', { p_user_id: userId, p_active: active });
    if (error) throw translateDatabaseError(error);
  },
};

/** Admin → Penarikan: transfer dilakukan admin sendiri di luar aplikasi; di sini hanya dicatat. */
export const AdminWithdrawalService = {
  async list(scope: 'requested' | 'done', signal?: AbortSignal): Promise<AdminWithdrawalDto[]> {
    let rpc = supabase.rpc('admin_list_withdrawals', { p_status: scope });
    if (signal) rpc = rpc.abortSignal(signal);
    const { data, error } = await rpc;
    if (error) throw translateDatabaseError(error);
    type Row = {
      id: number;
      seller_name: string | null;
      shop_name: string | null;
      email: string | null;
      amount: number;
      bank_name: string;
      account_number: string | null;
      account_masked: string;
      account_holder: string | null;
      status: WithdrawalStatus;
      reference: string | null;
      reject_reason: string | null;
      payment_environment: string | null;
      created_at: string;
      processed_at: string | null;
    };
    return asArray<Row>(data, 'adminWithdrawalService').map((row) => ({
      id: row.id,
      sellerName: row.seller_name ?? 'Penjual',
      shopName: row.shop_name,
      email: row.email ?? '',
      amount: row.amount,
      bankName: row.bank_name,
      accountNumber: row.account_number,
      accountMasked: row.account_masked,
      accountHolder: row.account_holder,
      status: row.status,
      reference: row.reference,
      rejectReason: row.reject_reason,
      environment: row.payment_environment,
      createdAt: row.created_at,
      processedAt: row.processed_at,
    }));
  },

  async markPaid(id: number, reference: string): Promise<void> {
    const { error } = await supabase.rpc('admin_mark_withdrawal_paid', { p_withdrawal_id: id, p_reference: reference.trim() });
    if (error) throw translateDatabaseError(error);
  },

  async reject(id: number, reason: string): Promise<void> {
    const { error } = await supabase.rpc('admin_reject_withdrawal', { p_withdrawal_id: id, p_reason: reason.trim() });
    if (error) throw translateDatabaseError(error);
  },
};

export interface PushDeliveryDto {
  id: number;
  createdAt: string;
  status: 'no_tokens' | 'request_error' | 'ticket_error' | 'ticket_ok' | 'receipt_ok' | 'receipt_error';
  errorCode: string | null;
  errorMessage: string | null;
  tokenHint: string | null;
  title: string | null;
  recipient: string;
}

export interface PushHealthDto {
  prefsColumn: boolean;
  triggerNews: boolean;
  triggerPush: boolean;
  secretUrl: boolean;
  secretUrlMatches: boolean;
  secretKey: boolean;
  devices: number;
  devicesAndroid: number;
  devicesNews: number;
  usersWithDevice: number;
  last24h: Record<string, number>;
  recent: PushDeliveryDto[];
}

/** Admin → Cek notifikasi: status jalur push (tanpa isi secret, tanpa token lengkap). */
export const AdminPushService = {
  async health(signal?: AbortSignal): Promise<PushHealthDto> {
    let rpc = supabase.rpc('admin_push_health');
    if (signal) rpc = rpc.abortSignal(signal);
    const { data, error } = await rpc;
    if (error) throw translateDatabaseError(error);
    const j = (data ?? {}) as Record<string, unknown>;
    type Row = { id: number; created_at: string; status: PushDeliveryDto['status']; error_code: string | null; error_message: string | null; token_hint: string | null; title: string | null; recipient: string };
    return {
      prefsColumn: j.prefs_column === true,
      triggerNews: j.trigger_news === true,
      triggerPush: j.trigger_push === true,
      secretUrl: j.secret_url === true,
      secretUrlMatches: j.secret_url_matches === true,
      secretKey: j.secret_key === true,
      devices: Number(j.devices ?? 0),
      devicesAndroid: Number(j.devices_android ?? 0),
      devicesNews: Number(j.devices_news ?? 0),
      usersWithDevice: Number(j.users_with_device ?? 0),
      last24h: (j.last_24h ?? {}) as Record<string, number>,
      recent: ((j.recent ?? []) as Row[]).map((row) => ({
        id: row.id,
        createdAt: row.created_at,
        status: row.status,
        errorCode: row.error_code,
        errorMessage: row.error_message,
        tokenHint: row.token_hint,
        title: row.title,
        recipient: row.recipient,
      })),
    };
  },

  /** Minta server mengambil receipt Expo (tiket ≥ 15 menit). */
  async checkReceipts(): Promise<string> {
    const { data, error } = await supabase.rpc('admin_check_push_receipts');
    if (error) throw translateDatabaseError(error);
    return String(data ?? '');
  },
};

export type RevenuePeriod = 'today' | '7_days' | 'month' | 'all';

export interface RevenueRowDto {
  period: RevenuePeriod;
  /** Total pendapatan LetCycle = sellerFee + buyerFee. */
  adminFee: number;
  /** Biaya admin yang dipotong dari penjual. */
  sellerFee: number;
  /** Biaya layanan yang dibayar pembeli. */
  buyerFee: number;
  completedOrders: number;
  shippingCollected: number;
  environment: 'sandbox' | 'production';
}

export interface FeeSettingsInput {
  rateSameCity: number;
  rateSameProvince: number;
  rateOtherProvince: number;
  adminFeePercent: number;
  buyerFeePercent: number;
}

/** Admin → Pendapatan & Tarif: angka dihitung database; aplikasi hanya menampilkan. */
export const AdminRevenueService = {
  async revenue(signal?: AbortSignal): Promise<RevenueRowDto[]> {
    let rpc = supabase.rpc('admin_revenue_split');
    if (signal) rpc = rpc.abortSignal(signal);
    let { data, error } = await rpc;
    if (error?.code === 'PGRST202') {
      // Migrasi biaya layanan pembeli belum dijalankan: hanya biaya admin penjual.
      let legacy = supabase.rpc('admin_revenue');
      if (signal) legacy = legacy.abortSignal(signal);
      ({ data, error } = await legacy);
    }
    if (error) throw translateDatabaseError(error);
    type Row = {
      period: RevenuePeriod;
      seller_fee?: number | string;
      buyer_fee?: number | string;
      admin_fee?: number | string;
      completed_orders: number | string;
      shipping_collected: number | string;
      environment: string;
    };
    return asArray<Row>(data, 'adminRevenueService').map((row) => ({
      period: row.period,
      sellerFee: Number(row.seller_fee ?? row.admin_fee ?? 0),
      buyerFee: Number(row.buyer_fee ?? 0),
      adminFee: Number(row.seller_fee ?? row.admin_fee ?? 0) + Number(row.buyer_fee ?? 0),
      completedOrders: Number(row.completed_orders),
      shippingCollected: Number(row.shipping_collected),
      environment: row.environment === 'production' ? 'production' : 'sandbox',
    }));
  },

  async updateFees(input: FeeSettingsInput): Promise<void> {
    const { error } = await supabase.rpc('admin_update_fees', {
      p_rate_same_city: input.rateSameCity,
      p_rate_same_province: input.rateSameProvince,
      p_rate_other_province: input.rateOtherProvince,
      p_admin_fee_percent: input.adminFeePercent,
      p_buyer_fee_percent: input.buyerFeePercent,
    });
    if (error) throw translateDatabaseError(error);
  },
};
