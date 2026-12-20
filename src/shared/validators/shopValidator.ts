import { AuthError } from '@/shared/errors';
import type { ProductFormValues, ProductInput, ShopInput } from '@/shared/types/shop';

/** Batas yang sama dengan constraint profiles & products di supabase/setup.sql. */
export const ShopLimits = {
  maxPhotos: 5,
  minWithdrawal: 10_000,
  priceMax: 100_000_000,
  stockMax: 100_000,
  weightMax: 100_000,
} as const;

function length(value: string, min: number, max: number, field: string): string {
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) throw new AuthError(`${field} harus ${min}–${max} karakter.`, 'VALIDATION');
  return trimmed;
}

/** Angka bulat dari teks input ("25.000" / "25000"). */
function integer(text: string, field: string, min: number, max: number): number {
  const value = Number(text.replace(/[.\s]/g, ''));
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new AuthError(`${field} harus angka bulat ${min.toLocaleString('id-ID')}–${max.toLocaleString('id-ID')}.`, 'VALIDATION');
  }
  return value;
}

export const ShopValidator = {
  shop(input: ShopInput): ShopInput {
    const shopDescription = input.shopDescription.trim();
    if (shopDescription.length > 500) throw new AuthError('Deskripsi toko maksimal 500 karakter.', 'VALIDATION');
    return {
      shopName: length(input.shopName, 3, 60, 'Nama toko'),
      shopCity: length(input.shopCity, 2, 60, 'Kota toko'),
      shopDescription,
    };
  },

  product(values: ProductFormValues, photoCount: number): ProductInput {
    if (!values.categoryId) throw new AuthError('Pilih kategori produk.', 'VALIDATION');
    if (photoCount > ShopLimits.maxPhotos) throw new AuthError(`Maksimal ${ShopLimits.maxPhotos} foto.`, 'VALIDATION');
    if (values.publish && photoCount === 0) throw new AuthError('Tambahkan minimal 1 foto sebelum produk ditampilkan.', 'VALIDATION');
    const sku = values.sku.trim();
    if (sku && !/^[A-Za-z0-9-]{1,30}$/.test(sku)) throw new AuthError('SKU hanya huruf, angka, atau tanda -, maks. 30.', 'VALIDATION');
    return {
      categoryId: values.categoryId,
      name: length(values.name, 3, 100, 'Nama produk'),
      description: length(values.description, 10, 2000, 'Deskripsi'),
      price: integer(values.price, 'Harga', 1, ShopLimits.priceMax),
      stock: integer(values.stock, 'Stok', 0, ShopLimits.stockMax),
      weightGram: values.weightGram.trim() ? integer(values.weightGram, 'Berat', 1, ShopLimits.weightMax) : null,
      sku: sku || null,
      status: values.publish ? 'active' : 'draft',
    };
  },

  withdrawal(amountText: string, bank: string, account: string, available: number) {
    const amount = integer(amountText, 'Jumlah penarikan', ShopLimits.minWithdrawal, Math.max(ShopLimits.minWithdrawal, available));
    const digits = account.replace(/\D/g, '');
    if (digits.length < 6 || digits.length > 20) throw new AuthError('Nomor rekening harus 6–20 digit.', 'VALIDATION');
    return { amount, bank: length(bank, 2, 40, 'Nama bank/e-wallet'), account: digits };
  },
};
