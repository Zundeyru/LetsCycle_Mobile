import { notificationTarget } from '@/shared/notificationRoutes';
import type { NotificationDto, PushPrefs } from '@/shared/types/notifications';
import type { NotificationRow } from '@/shared/types/supabase';
import { asArray } from '@/shared/errors';

import { supabase } from './client';
import { translateDatabaseError } from './errors';

function toDto(row: Pick<NotificationRow, 'id' | 'title' | 'body' | 'link' | 'data' | 'read_at' | 'created_at'>): NotificationDto {
  const target = notificationTarget(row);
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    category: target.category,
    url: target.url,
    orderCode: target.orderCode,
    read: row.read_at !== null,
    createdAt: row.created_at,
  };
}

/** Riwayat notifikasi in-app (tabel notifications, sama dengan web) + registrasi perangkat push. */
export const NotificationService = {
  async list(page: number, pageSize: number, signal?: AbortSignal) {
    const from = page * pageSize;
    let query = supabase
      .from('notifications')
      .select('id, title, body, link, data, read_at, created_at')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + pageSize);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    const rows = asArray<NotificationRow>(data, 'notificationService');
    return { items: rows.slice(0, pageSize).map(toDto), hasMore: rows.length > pageSize };
  },

  async unreadCount(): Promise<number> {
    const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
    if (error) throw translateDatabaseError(error);
    return count ?? 0;
  },

  async markRead(id: number): Promise<void> {
    const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id).is('read_at', null);
    if (error) throw translateDatabaseError(error);
  },

  async markAllRead(): Promise<void> {
    const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
    if (error) throw translateDatabaseError(error);
  },

  /** Notifikasi lama dari web: cari id pesanan dari kodenya (RLS: hanya pembeli/penjual pesanan itu). */
  async orderIdByCode(code: string): Promise<number | null> {
    const { data, error } = await supabase.from('orders').select('id').eq('code', code).maybeSingle<{ id: number }>();
    if (error) throw translateDatabaseError(error);
    return data?.id ?? null;
  },

  /** Lewat jalur sungguhan: notifications -> trigger -> Edge Function send-push -> Expo. */
  async sendTest(): Promise<void> {
    const { error } = await supabase.rpc('send_test_notification');
    if (error) throw translateDatabaseError(error);
  },

  async registerToken(token: string, platform: 'ios' | 'android', deviceName: string | null, prefs: PushPrefs): Promise<void> {
    const { error } = await supabase.rpc('register_push_token', {
      p_token: token,
      p_platform: platform,
      p_device_name: deviceName,
      p_prefs: prefs,
    });
    if (error) throw translateDatabaseError(error);
  },

  async unregisterToken(token: string): Promise<void> {
    const { error } = await supabase.rpc('unregister_push_token', { p_token: token });
    if (error) throw translateDatabaseError(error);
  },

  async setPrefs(token: string, prefs: PushPrefs): Promise<void> {
    const { error } = await supabase.rpc('set_push_prefs', { p_token: token, p_prefs: prefs });
    if (error) throw translateDatabaseError(error);
  },
};
