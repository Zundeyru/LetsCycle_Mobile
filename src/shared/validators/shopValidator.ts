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

/** Ukuran dus: diisi ketiganya (1–300 cm) atau dikosongkan semua. */
function productDimensions(values: ProductFormValues): ProductInput['dimensions'] {
  const raw = [values.lengthCm ?? '', values.widthCm ?? '', values.heightCm ?? ''].map((value) => value.trim());
  if (raw.every((value) => !value)) return null;
  if (raw.some((value) => !value)) throw new AuthError('Isi panjang, lebar, dan tinggi dus sekaligus (atau kosongkan ketiganya).', 'VALIDATION');
  const [lengthCm, widthCm, heightCm] = raw.map((value, index) => integer(value, ['Panjang', 'Lebar', 'Tinggi'][index], 1, 300));
  return { lengthCm, widthCm, heightCm };
}

export const ShopValidator = {
  shop(input: ShopInput): ShopInput {
    const shopDescription = input.shopDescription.trim();
    if (shopDescription.length > 500) throw new AuthError('Deskripsi toko maksimal 500 karakter.', 'VALIDATION');
    if (!input.cityCode) throw new AuthError('Pilih kabupaten/kota asal pengiriman toko dari daftar.', 'VALIDATION');
    const pickupAddress = input.pickupAddress.trim();
    if (pickupAddress && (pickupAddress.length < 5 || pickupAddress.length > 300)) {
      throw new AuthError('Alamat penjemputan 5–300 karakter (atau kosongkan).', 'VALIDATION');
    }
    return {
      shopName: length(input.shopName, 3, 60, 'Nama toko'),
      shopCity: length(input.shopCity, 2, 60, 'Kota toko'),
      shopDescription,
      cityCode: input.cityCode,
      pin: input.pin,
      pickupAddress,
    };
  },

  product(values: ProductFormValues, photoCount: number, options: { requireWeight?: boolean } = {}): ProductInput {
    if (!values.categoryId) throw new AuthError('Pilih kategori produk.', 'VALIDATION');
    if (photoCount > ShopLimits.maxPhotos) throw new AuthError(`Maksimal ${ShopLimits.maxPhotos} foto.`, 'VALIDATION');
    if (values.publish && photoCount === 0) throw new AuthError('Tambahkan minimal 1 foto sebelum produk ditampilkan.', 'VALIDATION');
    if (options.requireWeight && !values.weightGram.trim()) {
      throw new AuthError('Isi berat produk (gram) supaya ongkir bisa dihitung.', 'VALIDATION');
    }
    const sku = values.sku.trim();
    if (sku && !/^[A-Za-z0-9-]{1,30}$/.test(sku)) throw new AuthError('SKU hanya huruf, angka, atau tanda -, maks. 30.', 'VALIDATION');
    return {
      categoryId: values.categoryId,
      name: length(values.name, 3, 100, 'Nama produk'),
      description: length(values.description, 10, 2000, 'Deskripsi'),
      price: integer(values.price, 'Harga', 1, ShopLimits.priceMax),
      stock: integer(values.stock, 'Stok', 0, ShopLimits.stockMax),
      weightGram: values.weightGram.trim() ? integer(values.weightGram, 'Berat', 1, ShopLimits.weightMax) : null,
      dimensions: productDimensions(values),
      sku: sku || null,
      status: values.publish ? 'active' : 'draft',
    };
  },

  withdrawal(amountText: string, bank: string, account: string, available: number, holder = '') {
    const amount = integer(amountText, 'Jumlah penarikan', ShopLimits.minWithdrawal, Math.max(ShopLimits.minWithdrawal, available));
    const digits = account.replace(/\D/g, '');
    if (digits.length < 6 || digits.length > 20) throw new AuthError('Nomor rekening harus 6–20 digit.', 'VALIDATION');
    return {
      amount,
      bank: length(bank, 2, 40, 'Nama bank/e-wallet'),
      account: digits,
      holder: holder.trim() ? length(holder, 2, 80, 'Nama pemilik rekening') : null,
    };
  },
};
