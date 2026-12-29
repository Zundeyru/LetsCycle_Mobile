import type { OrderDto } from '@/shared/types/marketplace';
import { StorageBuckets, type OrderItemRow, type OrderRow, type OrderStatus } from '@/shared/types/supabase';
import { MarketplaceValidator } from '@/shared/validators/marketplaceValidator';
import { asArray } from '@/shared/errors';

import { publicUrl } from './authService';
import { supabase } from './client';
import { translateDatabaseError } from './errors';
import { productImageUrl } from './productService';

/** Pesanan + nama toko + item. FK ke profiles ada dua (pembeli & penjual), jadi nama FK disebut. */
export const ORDER_COLUMNS =
  'id, code, buyer_id, seller_id, status, subtotal, shipping_fee, total, courier, tracking_number, return_reason, address_snapshot, pay_deadline, created_at, paid_at, shipped_at, completed_at, cancelled_at, payment_environment, payment_method, shipping_zone, shipping_service, billable_weight_kg, shipping_rate_per_kg, admin_fee, admin_fee_percent, seller:profiles!orders_seller_id_fkey(shop_name, avatar_path), buyer:profiles!orders_buyer_id_fkey(full_name, avatar_path), order_items(id, product_id, name_snapshot, price_snapshot, image_snapshot, qty)';

export type OrderWithRelations = Omit<OrderRow, 'updated_at'> & {
  seller: { shop_name: string | null; avatar_path: string | null } | null;
  buyer: { full_name: string; avatar_path: string | null } | null;
  order_items: Omit<OrderItemRow, 'order_id'>[];
};

export function toOrderDto(row: OrderWithRelations): OrderDto {
  const address = row.address_snapshot;
  return {
    id: row.id,
    code: row.code,
    buyerId: row.buyer_id,
    sellerId: row.seller_id,
    buyerName: row.buyer?.full_name ?? 'Pembeli',
    buyerAvatarUrl: publicUrl(StorageBuckets.avatars, row.buyer?.avatar_path ?? null),
    sellerAvatarUrl: publicUrl(StorageBuckets.avatars, row.seller?.avatar_path ?? null),
    status: row.status,
    subtotal: row.subtotal,
    shippingFee: row.shipping_fee,
    total: row.total,
    courier: row.courier,
    trackingNumber: row.tracking_number,
    returnReason: row.return_reason,
    address: {
      label: address.label,
      recipient: address.recipient,
      phone: address.phone,
      fullAddress: address.full_address,
      city: address.city,
    },
    shopName: row.seller?.shop_name ?? 'Toko LetCycle',
    payDeadline: row.pay_deadline,
    createdAt: row.created_at,
    paidAt: row.paid_at,
    shippedAt: row.shipped_at,
    completedAt: row.completed_at,
    cancelledAt: row.cancelled_at,
    paidWithSimulation: row.payment_environment === 'dummy',
    paymentMethod: row.payment_method,
    adminFee: row.admin_fee ?? 0,
    adminFeePercent: Number(row.admin_fee_percent ?? 0),
    // total = subtotal + ongkir + biaya layanan pembeli (dihitung database); pesanan lama hasilnya 0.
    buyerFee: Math.max(0, row.total - row.subtotal - row.shipping_fee),
    shipping: {
      zone: row.shipping_zone,
      service: row.shipping_service,
      billableWeightKg: row.billable_weight_kg,
      ratePerKg: row.shipping_rate_per_kg,
    },
    items: row.order_items
      .map((item) => ({
        id: item.id,
        productId: item.product_id,
        name: item.name_snapshot,
        price: item.price_snapshot,
        imageUrl: productImageUrl(item.image_snapshot),
        qty: item.qty,
      }))
      .sort((a, b) => a.id - b.id),
  };
}

/** Semua perubahan status lewat RPC database (alur status tidak bisa dilompati dari aplikasi). */
async function callOrderRpc(name: string, args: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.rpc(name, args);
  if (error) throw translateDatabaseError(error);
}

export const OrderService = {
  /**
   * Satu halaman pesanan (Week 13: range() + infinite scroll). Mengambil pageSize + 1 baris untuk tahu
   * apakah masih ada halaman berikutnya. role 'buyer' = Pesanan Saya, 'seller' = Pesanan Masuk.
   */
  async page(
    role: 'buyer' | 'seller',
    userId: string,
    statuses: OrderStatus[],
    page: number,
    pageSize: number,
    signal?: AbortSignal,
  ): Promise<{ items: OrderDto[]; hasMore: boolean }> {
    const from = page * pageSize;
    let query = supabase
      .from('orders')
      .select(ORDER_COLUMNS)
      .eq(role === 'buyer' ? 'buyer_id' : 'seller_id', userId)
      .in('status', statuses)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + pageSize);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    const rows = asArray<OrderWithRelations>(data, 'orderService');
    return { items: rows.slice(0, pageSize).map(toOrderDto), hasMore: rows.length > pageSize };
  },

  /** Jumlah pesanan aktif milik pembeli (badge "Pesanan Saya" di Beranda). */
  async countAsBuyer(userId: string, statuses: OrderStatus[], signal?: AbortSignal): Promise<number> {
    let query = supabase
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('buyer_id', userId)
      .in('status', statuses);
    if (signal) query = query.abortSignal(signal);
    const { count, error } = await query;
    if (error) throw translateDatabaseError(error);
    return count ?? 0;
  },

  /** Jumlah pesanan per status untuk ringkasan Toko Saya. */
  async countAsSeller(userId: string, statuses: OrderStatus[]): Promise<number> {
    const { count, error } = await supabase
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', userId)
      .in('status', statuses);
    if (error) throw translateDatabaseError(error);
    return count ?? 0;
  },

  async get(id: number, signal?: AbortSignal): Promise<OrderDto | null> {
    let query = supabase.from('orders').select(ORDER_COLUMNS).eq('id', id);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query.maybeSingle();
    if (error) throw translateDatabaseError(error);
    return data ? toOrderDto(data as unknown as OrderWithRelations) : null;
  },

  /** Checkout seluruh keranjang; database memecahnya menjadi satu pesanan per toko. */
  async checkout(addressId: number): Promise<{ id: number; code: string }[]> {
    const { data, error } = await supabase.rpc('checkout', { p_address_id: addressId });
    if (error) throw translateDatabaseError(error);
    return asArray<Pick<OrderRow, 'id' | 'code'>>(data, 'orderService').map((order) => ({ id: order.id, code: order.code }));
  },

  cancel: (id: number) => callOrderRpc('cancel_order', { p_order_id: id }),
  complete: (id: number) => callOrderRpc('complete_order', { p_order_id: id }),
  requestReturn: (id: number, reason: string) =>
    callOrderRpc('request_return', { p_order_id: id, p_reason: MarketplaceValidator.returnReason(reason) }),

  // Penjual: paid -> packed, lalu packed -> shipped dengan kurir + nomor resi.
  process: (id: number) => callOrderRpc('process_order', { p_order_id: id }),
  ship: (id: number, courier: string, trackingNumber: string) => {
    const body = MarketplaceValidator.shipping(courier, trackingNumber);
    return callOrderRpc('ship_order', { p_order_id: id, p_courier: body.courier, p_tracking_number: body.trackingNumber });
  },

  /** product_id yang sudah diulas di pesanan ini. */
  async reviewedProductIds(orderId: number): Promise<number[]> {
    const { data, error } = await supabase.from('reviews').select('product_id').eq('order_id', orderId);
    if (error) throw translateDatabaseError(error);
    return asArray<{ product_id: number }>(data, 'orderService').map((row) => row.product_id);
  },

  async review(orderId: number, productId: number, rating: number, comment: string): Promise<void> {
    const body = MarketplaceValidator.review(rating, comment);
    const { error } = await supabase
      .from('reviews')
      .insert({ order_id: orderId, product_id: productId, rating: body.rating, comment: body.comment });
    if (error) throw translateDatabaseError(error);
  },
};
