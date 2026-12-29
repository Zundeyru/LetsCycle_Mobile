import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

import { AuthError, type AuthErrorCode } from '@/shared/errors';
import type { OrderStatus, PaymentRow, PaymentStatus } from '@/shared/types/supabase';

import { supabase } from './client';
import { translateDatabaseError } from './errors';
import { uniqueTopic } from './realtime';

/**
 * Pembayaran QRIS (Midtrans). Aplikasi hanya meminta dan menampilkan: QR dibuat, dicek, dan status lunas
 * ditetapkan oleh Edge Function + database (kunci Midtrans tidak pernah ada di aplikasi).
 */
export interface QrisPayment {
  orderCode: string;
  amount: number;
  qrUrl: string;
  expiresAt: string;
  environment: 'sandbox' | 'production';
}

export interface PaymentCheck {
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus | null;
}

const SERVICE_DOWN = 'Layanan pembayaran sedang bermasalah. Silakan coba kembali.';

/** Kode galat aplikasi dari status HTTP Edge Function (menentukan bisa diulang atau tidak). */
function codeFor(status: number): AuthErrorCode {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status >= 500) return 'SERVER';
  return 'VALIDATION';
}

/** Pesan dari Edge Function (sudah Bahasa Indonesia) atau pesan umum bila jaringan gagal. */
async function functionError(error: unknown): Promise<AuthError> {
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response | undefined;
    const status = response?.status ?? 500;
    try {
      const body = (await response?.json()) as { error?: unknown } | undefined;
      if (typeof body?.error === 'string' && body.error) return new AuthError(body.error, codeFor(status), { cause: error });
    } catch {
      // Badan bukan JSON (mis. fungsi belum dideploy) -> pesan umum di bawah.
    }
    if (status === 404) return new AuthError('Layanan pembayaran belum aktif. Hubungi admin LetCycle.', 'SERVER', { cause: error });
    return new AuthError(SERVICE_DOWN, 'SERVER', { cause: error });
  }
  if (error instanceof FunctionsFetchError) {
    return new AuthError('Tidak ada koneksi internet. Periksa jaringanmu lalu coba lagi.', 'NETWORK', { cause: error });
  }
  return new AuthError(SERVICE_DOWN, 'SERVER', { cause: error });
}

async function invoke<T>(name: string, orderId: number): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body: { order_id: orderId } });
  if (error) throw await functionError(error);
  if (!data) throw new AuthError(SERVICE_DOWN, 'SERVER');
  return data;
}

export const PaymentService = {
  /** Lingkungan pembayaran aktif (app_settings, bisa dibaca semua). Dipakai untuk pita "MODE UJI". */
  async environment(signal?: AbortSignal): Promise<'sandbox' | 'production'> {
    let query = supabase.from('app_settings').select('payment_environment').eq('id', 1);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query.maybeSingle();
    if (error) throw translateDatabaseError(error);
    return (data as { payment_environment?: string } | null)?.payment_environment === 'production' ? 'production' : 'sandbox';
  },

  /** Buat QRIS (atau pakai ulang QR aktif yang belum kedaluwarsa). */
  async createQris(orderId: number): Promise<QrisPayment> {
    const data = await invoke<{
      order_code: string;
      amount: number;
      qr_url: string;
      expires_at: string;
      environment: 'sandbox' | 'production';
    }>('create-qris', orderId);
    return {
      orderCode: data.order_code,
      amount: data.amount,
      qrUrl: data.qr_url,
      expiresAt: data.expires_at,
      environment: data.environment,
    };
  },

  /** Tanya status ke Midtrans lewat server (cadangan bila notifikasi webhook terlambat). */
  async check(orderId: number): Promise<PaymentCheck> {
    const data = await invoke<{ payment_status: PaymentStatus; order_status: OrderStatus | null }>('check-payment', orderId);
    return { paymentStatus: data.payment_status, orderStatus: data.order_status };
  },

  /** Status pembayaran terbaru dari database (dibaca lewat RLS: hanya pembeli pesanan). */
  async latestStatus(orderId: number): Promise<PaymentStatus | null> {
    const { data, error } = await supabase
      .from('payments')
      .select('status')
      .eq('order_id', orderId)
      .order('attempt', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw translateDatabaseError(error);
    return (data as Pick<PaymentRow, 'status'> | null)?.status ?? null;
  },

  /**
   * Dengarkan perubahan pembayaran pesanan ini lewat Supabase Realtime. Mengembalikan fungsi berhenti.
   * Realtime menghormati RLS, jadi hanya pembeli pesanan yang menerima perubahan.
   */
  subscribe(orderId: number, onChange: (status: PaymentStatus) => void): () => void {
    const channel = supabase
      .channel(uniqueTopic(`payment-${orderId}`))
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'payments', filter: `order_id=eq.${orderId}` },
        (payload) => {
          const row = payload.new as Partial<PaymentRow> | undefined;
          if (row?.status) onChange(row.status);
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
