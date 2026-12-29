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
  service: 'reguler' | 'kargo';
  actual_weight_kg: number | string;
  volume_weight_kg: number | string;
  billable_weight_kg: number;
  rate_per_kg: number;
  shipping_fee: number;
  subtotal: number;
}

/**
 * Ongkir per toko untuk keranjang saat ini (RPC shipping_quote). Angkanya dihitung DATABASE dengan fungsi
 * yang sama dengan checkout, jadi yang tampil = yang tersimpan di pesanan. Aplikasi hanya menampilkan.
 */
export const ShippingService = {
  async quote(addressId: number, signal?: AbortSignal): Promise<ShippingQuoteDto[]> {
    let rpc = supabase.rpc('shipping_quote', { p_address_id: addressId });
    if (signal) rpc = rpc.abortSignal(signal);
    const { data, error } = await rpc;
    if (error) throw translateDatabaseError(error);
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
    }));
  },
};

export const SHIPPING_ZONE_LABEL: Record<ShippingZone, string> = {
  same_city: 'sesama kota',
  same_province: 'sesama provinsi',
  other_province: 'antarprovinsi',
};
