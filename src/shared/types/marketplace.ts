import type { OrderStatus, ProductStatus } from '@/shared/types/supabase';

/** DTO marketplace yang dipakai UI. Dipetakan dari baris Supabase di src/lib/supabase/*Service.ts. */

export interface ProductCategoryDto {
  id: number;
  name: string;
  slug: string;
}

export interface ShopSummary {
  sellerId: string;
  shopName: string;
  shopCity: string | null;
  /** Foto profil penjual (publik), null bila belum ada. */
  avatarUrl: string | null;
}

export interface ProductSummaryDto {
  id: number;
  name: string;
  /** Rupiah (integer). */
  price: number;
  stock: number;
  status: ProductStatus;
  imageUrl: string | null;
  categoryName: string;
  shop: ShopSummary;
}

export interface ProductDetailDto extends ProductSummaryDto {
  description: string;
  sku: string | null;
  weightGram: number | null;
  /** Foto utama lalu foto tambahan (maks. 5), sudah berupa URL publik. */
  imageUrls: string[];
}

export interface ReviewDto {
  id: number;
  rating: number;
  comment: string;
  createdAt: string;
  buyerName: string;
  /** Foto profil penulis ulasan (publik). */
  buyerAvatarUrl: string | null;
}

export interface ReviewSummary {
  average: number | null;
  count: number;
  reviews: ReviewDto[];
}

export interface CartItemDto {
  productId: number;
  qty: number;
  name: string;
  price: number;
  stock: number;
  status: ProductStatus;
  imageUrl: string | null;
  shop: ShopSummary;
}

export interface AddressDto {
  id: number;
  label: string;
  recipient: string;
  phone: string;
  fullAddress: string;
  /** Nama kota (teks; dipakai web). Untuk alamat baru diisi otomatis dari kota yang dipilih. */
  city: string;
  /** Kode kota (tabel cities). Null = alamat lama: perlu "Lengkapi kota" sebelum checkout. */
  cityCode: string | null;
  /** Titik lokasi (dianjurkan, tidak wajib). */
  pin: { latitude: number; longitude: number } | null;
  isDefault: boolean;
}

export type AddressInput = Omit<AddressDto, 'id'>;

export interface OrderItemDto {
  id: number;
  productId: number | null;
  name: string;
  price: number;
  imageUrl: string | null;
  qty: number;
}

export interface OrderDto {
  id: number;
  code: string;
  buyerId: string | null;
  sellerId: string | null;
  buyerName: string;
  /** Foto profil pembeli & penjual (publik), untuk lawan transaksi di detail pesanan. */
  buyerAvatarUrl: string | null;
  sellerAvatarUrl: string | null;
  status: OrderStatus;
  subtotal: number;
  shippingFee: number;
  total: number;
  courier: string | null;
  trackingNumber: string | null;
  returnReason: string | null;
  address: { label: string; recipient: string; phone: string; fullAddress: string; city: string };
  shopName: string;
  payDeadline: string;
  createdAt: string;
  paidAt: string | null;
  shippedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  /** true = dibayar dengan uang simulasi lama (sebelum QRIS); ditampilkan berlabel "Simulasi". */
  paidWithSimulation: boolean;
  paymentMethod: 'simulasi' | 'qris' | null;
  /** Biaya admin LetCycle yang dipotong dari penjual. Hanya ditampilkan ke penjual. */
  adminFee: number;
  adminFeePercent: number;
  /** Biaya layanan LetCycle yang dibayar pembeli (sudah termasuk di total; pesanan lama: 0). */
  buyerFee: number;
  /** Rincian ongkir yang dihitung database saat checkout (null untuk pesanan lama). */
  shipping: {
    zone: ShippingZone | null;
    service: 'reguler' | 'kargo' | null;
    billableWeightKg: number | null;
    ratePerKg: number | null;
  };
  items: OrderItemDto[];
}

export type ShippingZone = 'same_city' | 'same_province' | 'other_province';

/** Rincian ongkir satu toko dari RPC shipping_quote (dihitung database). */
export interface ShippingQuoteDto {
  sellerId: string;
  shopName: string;
  originCity: string;
  destinationCity: string;
  zone: ShippingZone;
  /** Hanya pesanan/quote lama; ongkir baru tidak lagi membedakan Reguler/Kargo. */
  service: 'reguler' | 'kargo' | null;
  actualWeightKg: number;
  volumeWeightKg: number;
  billableWeightKg: number;
  ratePerKg: number;
  shippingFee: number;
  subtotal: number;
  /** Biaya layanan pembeli untuk toko ini (RPC buyer_fee_quote, dihitung database). */
  buyerFee: number;
  buyerFeePercent: number;
}
