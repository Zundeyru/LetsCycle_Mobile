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
  city: string;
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
  items: OrderItemDto[];
}
