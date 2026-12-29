import { AuthError, isAuthError, asArray } from '@/shared/errors';
import type { SellerBalance, ShopInput, WithdrawalDto, WithdrawalStatus } from '@/shared/types/shop';
import { ShopValidator } from '@/shared/validators/shopValidator';

import { supabase } from './client';
import { ShopLocationService } from './shopLocationService';
import { translateDatabaseError } from './errors';

/** Nama toko unik (index lower(shop_name)): pesan khusus untuk galat 23505. */
function shopError(error: { code?: string; message: string }) {
  if (error.code === '23505') return new AuthError('Nama toko sudah dipakai. Coba nama lain.', 'CONFLICT');
  return translateDatabaseError(error);
}

/**
 * Toko = kolom shop_* di profil (satu akun untuk membeli dan berjualan, sama dengan web).
 * Tidak ada "mode penjual": membuka toko hanya mengisi data toko dan mengaktifkannya.
 */
export const ShopService = {
  async save(userId: string, input: ShopInput, active = true): Promise<void> {
    const body = ShopValidator.shop(input);
    const { error } = await supabase
      .from('profiles')
      .update({ shop_name: body.shopName, shop_city: body.shopCity, shop_description: body.shopDescription, shop_active: active })
      .eq('id', userId);
    if (error) throw shopError(error);
    // Fase 2: kota asal pengiriman + titik penjemputan (tabel terpisah, hanya pemilik & admin yang bisa membaca).
    await ShopLocationService.save(userId, { cityCode: body.cityCode ?? '', pin: body.pin, address: body.pickupAddress || null });
  },

  /** Tutup sementara: produk tidak bisa diubah & saldo tidak bisa ditarik sampai toko dibuka lagi. */
  async setActive(userId: string, active: boolean): Promise<void> {
    const { error } = await supabase.from('profiles').update({ shop_active: active }).eq('id', userId);
    if (error) throw shopError(error);
  },

  async balance(): Promise<SellerBalance> {
    const { data, error } = await supabase.rpc('seller_balance').single<{ available: number; on_hold: number; withdrawn: number }>();
    if (error) throw translateDatabaseError(error);
    return { available: data.available, onHold: data.on_hold, withdrawn: data.withdrawn };
  },

  async withdrawals(signal?: AbortSignal): Promise<WithdrawalDto[]> {
    let query = supabase
      .from('withdrawals')
      .select('id, amount, bank_name, account_masked, created_at, payment_environment, status, account_holder, reference, reject_reason, processed_at')
      .order('created_at', { ascending: false })
      .limit(50);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    type Row = {
      id: number;
      amount: number;
      bank_name: string;
      account_masked: string;
      created_at: string;
      payment_environment: string | null;
      status: WithdrawalStatus;
      account_holder: string | null;
      reference: string | null;
      reject_reason: string | null;
      processed_at: string | null;
    };
    return asArray<Row>(data, 'shopService').map((row) => ({
      id: row.id,
      amount: row.amount,
      bankName: row.bank_name,
      accountMasked: row.account_masked,
      createdAt: row.created_at,
      simulated: row.payment_environment === 'dummy',
      status: row.status,
      accountHolder: row.account_holder,
      reference: row.reference,
      rejectReason: row.reject_reason,
      processedAt: row.processed_at,
    }));
  },

  /** Ajukan penarikan: saldo langsung dicadangkan, admin mentransfer manual lalu mencatat nomor referensi. */
  async withdraw(amountText: string, bank: string, account: string, available: number, holder = ''): Promise<void> {
    try {
      const body = ShopValidator.withdrawal(amountText, bank, account, available, holder);
      const { error } = await supabase.rpc('request_withdrawal', {
        p_amount: body.amount,
        p_bank: body.bank,
        p_account: body.account,
        p_holder: body.holder,
      });
      if (error) throw translateDatabaseError(error);
    } catch (error) {
      if (isAuthError(error)) throw error;
      throw new AuthError('Penarikan gagal. Coba lagi.', 'SERVER', { cause: error });
    }
  },
};
