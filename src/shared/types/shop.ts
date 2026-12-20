import type { ProductStatus } from '@/shared/types/supabase';

export interface ShopInput {
  shopName: string;
  shopCity: string;
  shopDescription: string;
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
}
