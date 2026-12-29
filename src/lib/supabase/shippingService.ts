import { asArray } from '@/shared/errors';
import type { ShippingQuoteDto, ShippingZone } from '@/shared/types/marketplace';

import { supabase } from './client';
import { translateDatabaseError } from './errors';

interface QuoteRow {
  seller_id: string;
  shop_name: string | null;
  origin_city_name: string;
  destination_city_name: string;
  zone: ShippingZone;
  service: 'reguler' | 'kargo' | null;
  actual_weight_kg: number | string;
  volume_weight_kg: number | string;
  billable_weight_kg: number;
  rate_per_kg: number;
  shipping_fee: number;
  subtotal: number;
}

interface FeeRow {
  seller_id: string;
  buyer_fee_percent: number | string;
  buyer_fee: number;
}

/**
 * Ongkir per toko untuk keranjang saat ini (RPC shipping_quote). Angkanya dihitung DATABASE dengan fungsi
 * yang sama dengan checkout, jadi yang tampil = yang tersimpan di pesanan. Aplikasi hanya menampilkan.
 */
export interface ShippingSettings {
  /** Pembagi berat volume (p × l × t cm ÷ pembagi = kg). */
  volumetricDivisor: number;
  rateSameCity: number;
  rateSameProvince: number;
  rateOtherProvince: number;
  /** Persentase biaya admin LetCycle dari subtotal produk (dipotong dari penjual). */
  adminFeePercent: number;
  /** Persentase biaya layanan dari subtotal produk (dibayar pembeli). */
  buyerFeePercent: number;
}

let settingsCache: Promise<ShippingSettings> | null = null;

export const ShippingService = {
  /** Pembagi & tarif dari app_settings (bisa dibaca semua). Dipakai untuk penjelasan, bukan untuk menghitung tagihan. */
  /** Setelah admin mengubah tarif/biaya: baca ulang dari database. */
  clearSettingsCache() {
    settingsCache = null;
  },

  settings(): Promise<ShippingSettings> {
    settingsCache ??= (async () => {
      const { data, error } = await supabase
        .from('app_settings')
        // '*': kolom baru (mis. buyer_fee_percent) boleh belum ada bila migrasinya belum dijalankan.
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      if (error) throw translateDatabaseError(error);
      const row = (data ?? {}) as Record<string, number | null>;
      return {
        volumetricDivisor: Number(row.volumetric_divisor ?? 5000),
        rateSameCity: Number(row.rate_same_city ?? 0),
        rateSameProvince: Number(row.rate_same_province ?? 0),
        rateOtherProvince: Number(row.rate_other_province ?? 0),
        adminFeePercent: Number(row.admin_fee_percent ?? 0),
        buyerFeePercent: Number(row.buyer_fee_percent ?? 0),
      };
    })().catch((error: unknown) => {
      settingsCache = null;
      throw error;
    });
    return settingsCache;
  },

  async quote(addressId: number, signal?: AbortSignal): Promise<ShippingQuoteDto[]> {
    let rpc = supabase.rpc('shipping_quote', { p_address_id: addressId });
    let feeRpc = supabase.rpc('buyer_fee_quote', { p_address_id: addressId });
    if (signal) {
      rpc = rpc.abortSignal(signal);
      feeRpc = feeRpc.abortSignal(signal);
    }
    const [{ data, error }, fees] = await Promise.all([rpc, feeRpc]);
    if (error) throw translateDatabaseError(error);
    // Fungsi belum ada (migrasi biaya layanan belum dijalankan) -> database juga belum menambah biaya: 0.
    if (fees.error && fees.error.code !== 'PGRST202') throw translateDatabaseError(fees.error);
    const feeBySeller = new Map(
      asArray<FeeRow>(fees.error ? [] : fees.data, 'shippingService').map((row) => [row.seller_id, row]),
    );
    return asArray<QuoteRow>(data, 'shippingService').map((row) => ({
      sellerId: row.seller_id,
      shopName: row.shop_name ?? 'Toko LetCycle',
      originCity: row.origin_city_name,
      destinationCity: row.destination_city_name,
      zone: row.zone,
      service: row.service,
      actualWeightKg: Number(row.actual_weight_kg),
      volumeWeightKg: Number(row.volume_weight_kg),
      billableWeightKg: row.billable_weight_kg,
      ratePerKg: row.rate_per_kg,
      shippingFee: row.shipping_fee,
      subtotal: row.subtotal,
      buyerFee: feeBySeller.get(row.seller_id)?.buyer_fee ?? 0,
      buyerFeePercent: Number(feeBySeller.get(row.seller_id)?.buyer_fee_percent ?? 0),
    }));
  },
};

export const SHIPPING_ZONE_LABEL: Record<ShippingZone, string> = {
  same_city: 'sesama kota',
  same_province: 'sesama provinsi',
  other_province: 'antarprovinsi',
};
