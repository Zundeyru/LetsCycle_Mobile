import type { ProductStatus } from '@/shared/types/supabase';

export interface ShopInput {
  shopName: string;
  /** Nama kota (teks, tampil ke pembeli & web). Diisi otomatis dari kota yang dipilih. */
  shopCity: string;
  shopDescription: string;
  /** Fase 2: kota asal pengiriman (tabel cities), wajib. */
  cityCode: string | null;
  /** Titik penjemputan (dianjurkan) & alamat penjemputan (opsional): hanya pemilik & admin yang bisa melihat. */
  pin: { latitude: number; longitude: number } | null;
  pickupAddress: string;
}

/** Foto di form produk: sudah tersimpan di Storage, atau baru dipilih dari kamera/galeri. */
export type ProductPhoto = { kind: 'existing'; path: string; url: string } | { kind: 'new'; uri: string };

export interface SellerProductDto {
  id: number;
  name: string;
  price: number;
  stock: number;
  status: ProductStatus;
  takedownReason: string | null;
  imageUrl: string | null;
  categoryName: string;
}

export interface ProductFormValues {
  categoryId: number | null;
  name: string;
  description: string;
  price: string;
  stock: string;
  weightGram: string;
  /** Ukuran dus (cm) untuk berat volume; kosong semua = dihitung dari berat timbangan saja. */
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  sku: string;
  /** Penjual hanya boleh memilih aktif atau draf; status lain diatur database/admin. */
  publish: boolean;
}

export interface ProductInput {
  categoryId: number;
  name: string;
  description: string;
  price: number;
  stock: number;
  weightGram: number | null;
  dimensions: { lengthCm: number; widthCm: number; heightCm: number } | null;
  sku: string | null;
  status: 'active' | 'draft';
}

export interface EditableProduct {
  id: number;
  values: ProductFormValues;
  photos: ProductPhoto[];
  status: ProductStatus;
  takedownReason: string | null;
}

export interface SellerBalance {
  available: number;
  onHold: number;
  withdrawn: number;
}

export interface WithdrawalDto {
  id: number;
  amount: number;
  bankName: string;
  accountMasked: string;
  createdAt: string;
  /** Penarikan uang simulasi lama (sebelum QRIS): hanya riwayat, tidak memengaruhi saldo. */
  simulated: boolean;
  /** processed = data lama; requested = menunggu transfer admin; paid = sudah ditransfer; rejected = ditolak. */
  status: WithdrawalStatus;
  accountHolder: string | null;
  /** Nomor referensi transfer dari admin (status paid). */
  reference: string | null;
  rejectReason: string | null;
  processedAt: string | null;
}

export type WithdrawalStatus = 'processed' | 'requested' | 'paid' | 'rejected';

export const WITHDRAWAL_STATUS_LABEL: Record<WithdrawalStatus, string> = {
  processed: 'Simulasi lama',
  requested: 'Menunggu transfer',
  paid: 'Sudah ditransfer',
  rejected: 'Ditolak',
};

/** Admin → Penarikan: termasuk nomor rekening lengkap (hanya bisa dibaca admin). */
export interface AdminWithdrawalDto {
  id: number;
  sellerName: string;
  shopName: string | null;
  email: string;
  amount: number;
  bankName: string;
  accountNumber: string | null;
  accountMasked: string;
  accountHolder: string | null;
  status: WithdrawalStatus;
  reference: string | null;
  rejectReason: string | null;
  environment: string | null;
  createdAt: string;
  processedAt: string | null;
}
