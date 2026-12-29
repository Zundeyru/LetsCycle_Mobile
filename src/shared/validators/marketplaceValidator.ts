import { AuthError } from '@/shared/errors';
import type { AddressInput } from '@/shared/types/marketplace';

/** Batas yang sama dengan constraint tabel di supabase/setup.sql (database tetap memvalidasi ulang). */
export const MarketplaceLimits = {
  qtyMax: 99,
  reviewCommentMax: 1000,
  returnReasonMin: 10,
  returnReasonMax: 500,
} as const;

const PHONE_PATTERN = /^\+?[0-9 -]{8,20}$/;

function requireLength(value: string, min: number, max: number, field: string): string {
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw new AuthError(`${field} harus ${min}–${max} karakter.`, 'VALIDATION');
  }
  return trimmed;
}

function requireCityCode(code: string | null): string {
  if (!code || !/^[0-9]{2}\.[0-9]{2}$/.test(code)) throw new AuthError('Pilih kabupaten/kota dari daftar.', 'VALIDATION');
  return code;
}

export const MarketplaceValidator = {
  address(input: AddressInput): AddressInput {
    const phone = input.phone.trim();
    if (!PHONE_PATTERN.test(phone)) throw new AuthError('Nomor HP hanya angka, spasi, atau tanda -, 8–20 karakter.', 'VALIDATION');
    return {
      label: requireLength(input.label || 'Rumah', 1, 30, 'Label'),
      recipient: requireLength(input.recipient, 2, 100, 'Nama penerima'),
      phone,
      fullAddress: requireLength(input.fullAddress, 10, 300, 'Alamat lengkap'),
      city: requireLength(input.city, 2, 60, 'Kota'),
      // Fase 2: kota wajib dipilih dari daftar (ongkir dihitung per zona kota asal -> tujuan).
      cityCode: requireCityCode(input.cityCode),
      pin: input.pin,
      isDefault: input.isDefault,
    };
  },

  qty(value: number): number {
    if (!Number.isInteger(value) || value < 1 || value > MarketplaceLimits.qtyMax) {
      throw new AuthError(`Jumlah harus 1–${MarketplaceLimits.qtyMax}.`, 'VALIDATION');
    }
    return value;
  },

  review(rating: number, comment: string) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new AuthError('Pilih 1–5 bintang.', 'VALIDATION');
    const trimmed = comment.trim();
    if (trimmed.length > MarketplaceLimits.reviewCommentMax) {
      throw new AuthError(`Ulasan maksimal ${MarketplaceLimits.reviewCommentMax} karakter.`, 'VALIDATION');
    }
    return { rating, comment: trimmed };
  },

  returnReason(reason: string): string {
    return requireLength(reason, MarketplaceLimits.returnReasonMin, MarketplaceLimits.returnReasonMax, 'Alasan pengembalian');
  },

  shipping(courier: string, trackingNumber: string) {
    const c = requireLength(courier, 2, 30, 'Kurir');
    const t = trackingNumber.trim().toUpperCase();
    if (!/^[A-Z0-9-]{4,40}$/.test(t)) throw new AuthError('Nomor resi 4–40 huruf/angka atau tanda -.', 'VALIDATION');
    return { courier: c, trackingNumber: t };
  },
};
