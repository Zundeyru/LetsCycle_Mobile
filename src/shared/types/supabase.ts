/**
 * Bentuk baris tabel Supabase (sama dengan LetCycle Web). Sumber kebenaran:
 * supabase/setup.sql (salinan repo web) + supabase/migrations/*.sql.
 *
 * Catatan tipe Postgres -> JSON: bigint & numeric dikirim PostgREST sebagai number (aman untuk
 * rentang data aplikasi ini), timestamptz sebagai string ISO, jsonb sebagai object.
 * Layer API memetakan baris ini ke DTO yang dipakai UI (field yang tidak perlu tidak diteruskan).
 */

export type UserRole = 'admin' | 'user';

export interface ProfileRow {
  id: string;
  full_name: string;
  username: string | null;
  /** Hanya terbaca lewat RPC get_my_profile (tidak dibuka ke publik). */
  phone?: string | null;
  avatar_path: string | null;
  status: 'active' | 'suspended';
  shop_name: string | null;
  shop_description: string;
  shop_city: string | null;
  shop_active: boolean;
  created_at: string;
  updated_at?: string;
}

export interface AddressRow {
  id: number;
  user_id: string;
  label: string;
  recipient: string;
  phone: string;
  full_address: string;
  city: string;
  city_code: string | null;
  lat: number | null;
  lng: number | null;
  is_default: boolean;
  created_at: string;
}

export interface ProductCategoryRow {
  id: number;
  name: string;
  slug: string;
}

export type ProductStatus = 'active' | 'draft' | 'out_of_stock' | 'taken_down';

export interface ProductRow {
  id: number;
  seller_id: string;
  category_id: number;
  name: string;
  sku: string | null;
  description: string;
  /** Rupiah (integer). */
  price: number;
  stock: number;
  weight_gram: number | null;
  length_cm?: number | null;
  width_cm?: number | null;
  height_cm?: number | null;
  status: ProductStatus;
  takedown_reason: string | null;
  image_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductImageRow {
  id: number;
  product_id: number;
  path: string;
  position: number;
}

export interface CartItemRow {
  user_id: string;
  product_id: number;
  qty: number;
  created_at: string;
}

export type OrderStatus =
  | 'unpaid'
  | 'paid'
  | 'packed'
  | 'shipped'
  | 'completed'
  | 'cancelled'
  | 'return_requested'
  | 'returned';

export interface OrderRow {
  id: number;
  code: string;
  buyer_id: string | null;
  seller_id: string | null;
  address_snapshot: { label: string; recipient: string; phone: string; full_address: string; city: string };
  subtotal: number;
  shipping_fee: number;
  total: number;
  status: OrderStatus;
  courier: string | null;
  tracking_number: string | null;
  return_reason: string | null;
  pay_deadline: string;
  paid_at: string | null;
  shipped_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  /** Diisi database saat lunas: dummy = uang simulasi lama (tidak dihitung saldo), sandbox/production = QRIS Midtrans. */
  payment_environment: PaymentEnvironment | null;
  payment_method: 'simulasi' | 'qris' | null;
  /** Rincian ongkir (Fase 2): disimpan saat checkout, tidak berubah walau tarif berubah. */
  shipping_zone: 'same_city' | 'same_province' | 'other_province' | null;
  shipping_service: 'reguler' | 'kargo' | null;
  billable_weight_kg: number | null;
  shipping_rate_per_kg: number | null;
  /** Biaya admin LetCycle yang dikunci saat checkout (pesanan lama: 0). */
  admin_fee: number;
  admin_fee_percent: number | string;
}

export type PaymentEnvironment = 'dummy' | 'sandbox' | 'production';
export type PaymentStatus = 'pending' | 'settled' | 'expired' | 'failed' | 'refund_needed';

/** Baris tabel payments (hanya bisa dibaca pembeli pesanan; ditulis Edge Function). */
export interface PaymentRow {
  id: number;
  order_id: number;
  attempt: number;
  amount: number;
  status: PaymentStatus;
  environment: 'sandbox' | 'production';
  qr_url: string | null;
  expires_at: string;
  settled_at: string | null;
}

export interface OrderItemRow {
  id: number;
  order_id: number;
  product_id: number | null;
  name_snapshot: string;
  price_snapshot: number;
  image_snapshot: string | null;
  qty: number;
}

export interface ReviewRow {
  id: number;
  order_id: number;
  product_id: number;
  buyer_id: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface NewsRow {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_path: string | null;
  status: 'draft' | 'published';
  author_id: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TpsLocationRow {
  id: number;
  name: string;
  type: 'tps' | 'bank_sampah';
  address: string;
  city: string;
  phone: string | null;
  lat: number;
  lng: number;
  open_hours: string;
  accepted_waste: string[];
  is_active: boolean;
  /** Tambahan migrasi mobile (Week 10). */
  geofence_radius_m: number;
  created_at: string;
  updated_at: string;
}

export interface WasteCategoryRow {
  id: number;
  name: string;
  /** Rupiah per kg. */
  price_per_kg: number;
  description: string;
  is_active: boolean;
}

export type DepositStatus = 'scheduled' | 'completed' | 'cancelled';

/** Tambahan migrasi mobile (setoran sampah). */
export interface DepositRow {
  id: string;
  user_id: string;
  waste_category_id: number;
  tps_location_id: number | null;
  weight_kg: number;
  /** Dihitung trigger database: weight_kg x price_per_kg. */
  estimated_value: number;
  note: string | null;
  photo_path: string | null;
  status: DepositStatus;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface NotificationRow {
  id: number;
  user_id: string;
  title: string;
  body: string;
  /** Tautan halaman web (dipakai LetCycle Web). */
  link: string | null;
  /** Tujuan di aplikasi mobile, mis. { url: '/orders/12', category: 'orders' } (diisi trigger / Edge Function send-push). */
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

export interface PushTokenRow {
  id: number;
  user_id: string;
  token: string;
  platform: 'ios' | 'android';
  device_name: string | null;
  /** Kategori push yang aktif di perangkat ini (Week 11). */
  prefs: { orders?: boolean; deposits?: boolean; news?: boolean };
  created_at: string;
  updated_at: string;
}

export interface WishlistRow {
  user_id: string;
  product_id: number;
  created_at: string;
}

/** Nama bucket Storage (sama dengan web, + deposit-photos dari migrasi mobile). */
export const StorageBuckets = {
  productImages: 'product-images',
  avatars: 'avatars',
  newsImages: 'news-images',
  /** Privat: foto bukti setoran (dari kamera Week 6 atau galeri). */
  depositPhotos: 'deposit-photos',
} as const;
