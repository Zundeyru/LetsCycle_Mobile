import type { AddressDto, AddressInput } from '@/shared/types/marketplace';
import type { AddressRow } from '@/shared/types/supabase';
import { MarketplaceValidator } from '@/shared/validators/marketplaceValidator';
import { asArray } from '@/shared/errors';

import { supabase } from './client';
import { translateDatabaseError } from './errors';

const ADDRESS_COLUMNS = 'id, label, recipient, phone, full_address, city, city_code, lat, lng, is_default';

function toAddressDto(row: AddressRow): AddressDto {
  return {
    id: row.id,
    label: row.label,
    recipient: row.recipient,
    phone: row.phone,
    fullAddress: row.full_address,
    city: row.city,
    cityCode: row.city_code ?? null,
    pin: row.lat !== null && row.lng !== null && row.lat !== undefined && row.lng !== undefined ? { latitude: Number(row.lat), longitude: Number(row.lng) } : null,
    isDefault: row.is_default,
  };
}

/** Hanya satu alamat utama per user (unique index addresses_one_default): lepas yang lama dulu. */
async function clearDefault() {
  const { error } = await supabase.from('addresses').update({ is_default: false }).eq('is_default', true);
  if (error) throw translateDatabaseError(error);
}

export const AddressService = {
  async list(signal?: AbortSignal): Promise<AddressDto[]> {
    let query = supabase
      .from('addresses')
      .select(ADDRESS_COLUMNS)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: true });
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    return asArray<AddressRow>(data, 'addressService').map(toAddressDto);
  },

  async create(input: AddressInput, isFirst: boolean): Promise<AddressDto> {
    const body = MarketplaceValidator.address(input);
    const isDefault = body.isDefault || isFirst; // Alamat pertama otomatis jadi alamat utama.
    if (isDefault) await clearDefault();
    const { data, error } = await supabase
      .from('addresses')
      .insert({
        label: body.label,
        recipient: body.recipient,
        phone: body.phone,
        full_address: body.fullAddress,
        city: body.city,
        city_code: body.cityCode,
        lat: body.pin?.latitude ?? null,
        lng: body.pin?.longitude ?? null,
        is_default: isDefault,
      })
      .select(ADDRESS_COLUMNS)
      .single();
    if (error) throw translateDatabaseError(error);
    return toAddressDto(data as AddressRow);
  },

  async update(id: number, input: AddressInput): Promise<void> {
    const body = MarketplaceValidator.address(input);
    if (body.isDefault) await clearDefault();
    const { error } = await supabase
      .from('addresses')
      .update({
        label: body.label,
        recipient: body.recipient,
        phone: body.phone,
        full_address: body.fullAddress,
        city: body.city,
        city_code: body.cityCode,
        lat: body.pin?.latitude ?? null,
        lng: body.pin?.longitude ?? null,
        is_default: body.isDefault,
      })
      .eq('id', id);
    if (error) throw translateDatabaseError(error);
  },

  async setDefault(id: number): Promise<void> {
    await clearDefault();
    const { error } = await supabase.from('addresses').update({ is_default: true }).eq('id', id);
    if (error) throw translateDatabaseError(error);
  },

  async remove(id: number): Promise<void> {
    const { error } = await supabase.from('addresses').delete().eq('id', id);
    if (error) throw translateDatabaseError(error);
  },
};
