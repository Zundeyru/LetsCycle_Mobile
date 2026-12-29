import { asArray } from '@/shared/errors';
import type {
  CourierStop,
  CourierTaskDto,
  ShipmentDto,
  ShipmentEventDto,
  ShipmentEventRow,
  ShipmentRow,
  ShipmentStatus,
} from '@/shared/types/shipments';

import { supabase } from './client';
import { translateDatabaseError } from './errors';
import { uniqueTopic } from './realtime';

const SHIPMENT_COLUMNS =
  'id, order_id, order_code, kind, tracking_number, status, courier_name, external_courier, external_tracking, origin_city_code, destination_city_code, current_city_code, distance_km, item_count, billable_weight_kg, estimated_arrival, ready_at, assigned_at, picked_up_at, delivered_at, updated_at';

const toNumber = (value: number | string | null | undefined) => (value === null || value === undefined ? null : Number(value));

export function toShipmentDto(row: ShipmentRow): ShipmentDto {
  return {
    id: row.id,
    orderId: row.order_id,
    orderCode: row.order_code,
    kind: row.kind,
    trackingNumber: row.tracking_number,
    status: row.status,
    courierName: row.courier_name,
    externalCourier: row.external_courier,
    externalTracking: row.external_tracking,
    originCityCode: row.origin_city_code,
    destinationCityCode: row.destination_city_code,
    currentCityCode: row.current_city_code,
    distanceKm: toNumber(row.distance_km),
    itemCount: row.item_count,
    billableWeightKg: row.billable_weight_kg,
    estimatedArrival: row.estimated_arrival,
    readyAt: row.ready_at,
    pickedUpAt: row.picked_up_at,
    deliveredAt: row.delivered_at,
    updatedAt: row.updated_at,
  };
}

const toEventDto = (row: ShipmentEventRow): ShipmentEventDto => ({
  id: row.id,
  status: row.status,
  title: row.title,
  description: row.description,
  cityCode: row.city_code,
  isMajor: row.is_major,
  createdAt: row.created_at,
});

/** Pengiriman untuk pembeli & penjual. Semua perubahan status lewat RPC database. */
export const ShipmentService = {
  async forOrder(orderId: number, signal?: AbortSignal): Promise<ShipmentDto | null> {
    let query = supabase.from('shipments').select(SHIPMENT_COLUMNS).eq('order_id', orderId);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query.maybeSingle();
    if (error) throw translateDatabaseError(error);
    return data ? toShipmentDto(data as ShipmentRow) : null;
  },

  /** Riwayat perjalanan, terbaru dulu. */
  async events(shipmentId: number, signal?: AbortSignal): Promise<ShipmentEventDto[]> {
    let query = supabase
      .from('shipment_events')
      .select('id, shipment_id, status, title, description, city_code, is_major, actor_role, created_at')
      .eq('shipment_id', shipmentId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw translateDatabaseError(error);
    return asArray<ShipmentEventRow>(data, 'shipmentService').map(toEventDto);
  },

  /** Penjual: paket sudah dikemas dan siap dijemput kurir LetCycle. */
  async markReady(orderId: number): Promise<void> {
    const { error } = await supabase.rpc('mark_ready_for_pickup', { p_order_id: orderId });
    if (error) throw translateDatabaseError(error);
  },

  /**
   * Realtime (mengikuti RLS): pengiriman pesanan ini dibuat/berubah, atau ada kejadian baru di riwayatnya.
   * Mengembalikan fungsi berhenti.
   */
  subscribe(orderId: number, shipmentId: number | null, onChange: () => void): () => void {
    let channel = supabase
      .channel(uniqueTopic(`shipment-order-${orderId}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shipments', filter: `order_id=eq.${orderId}` }, onChange);
    if (shipmentId) {
      channel = channel.on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'shipment_events', filter: `shipment_id=eq.${shipmentId}` },
        onChange,
      );
    }
    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  },
};

type TaskJson = {
  id: number;
  tracking_number: string;
  order_code: string;
  status: ShipmentStatus;
  origin_city_code: string | null;
  destination_city_code: string | null;
  current_city_code: string | null;
  distance_km: number | string | null;
  item_count: number;
  billable_weight_kg: number | null;
  estimated_arrival: string | null;
  ready_at: string;
  mine: boolean;
  pickup?: StopJson;
  dropoff?: StopJson;
  items?: { name: string; qty: number }[];
};
type StopJson = { name: string; phone: string | null; address: string | null; city?: string | null; lat: number | null; lng: number | null; exact: boolean };

const toStop = (stop: StopJson | undefined): CourierStop | null =>
  stop
    ? {
        name: stop.name,
        phone: stop.phone,
        address: stop.address,
        city: stop.city ?? null,
        latitude: toNumber(stop.lat),
        longitude: toNumber(stop.lng),
        exact: stop.exact,
      }
    : null;

/** Mode kurir. Nama, HP, dan alamat hanya dikirim database setelah tugas diambil kurir ini. */
export const CourierService = {
  async isActive(signal?: AbortSignal): Promise<boolean> {
    let rpc = supabase.rpc('is_active_courier');
    if (signal) rpc = rpc.abortSignal(signal);
    const { data, error } = await rpc;
    if (error) throw translateDatabaseError(error);
    return data === true;
  },

  async tasks(scope: 'available' | 'mine', signal?: AbortSignal): Promise<ShipmentDto[]> {
    let rpc = supabase.rpc('courier_tasks', { p_scope: scope });
    if (signal) rpc = rpc.abortSignal(signal);
    const { data, error } = await rpc;
    if (error) throw translateDatabaseError(error);
    return asArray<ShipmentRow>(data, 'courierService').map(toShipmentDto);
  },

  async task(id: number, signal?: AbortSignal): Promise<CourierTaskDto> {
    let rpc = supabase.rpc('courier_task', { p_shipment_id: id });
    if (signal) rpc = rpc.abortSignal(signal);
    const { data, error } = await rpc;
    if (error) throw translateDatabaseError(error);
    const row = data as TaskJson;
    return {
      id: row.id,
      trackingNumber: row.tracking_number,
      orderCode: row.order_code,
      status: row.status,
      originCityCode: row.origin_city_code,
      destinationCityCode: row.destination_city_code,
      currentCityCode: row.current_city_code,
      distanceKm: toNumber(row.distance_km),
      itemCount: row.item_count,
      billableWeightKg: row.billable_weight_kg,
      estimatedArrival: row.estimated_arrival,
      readyAt: row.ready_at,
      mine: row.mine,
      pickup: toStop(row.pickup),
      dropoff: toStop(row.dropoff),
      items: row.items ?? [],
    };
  },

  async claim(id: number): Promise<void> {
    const { error } = await supabase.rpc('courier_claim', { p_shipment_id: id });
    if (error) throw translateDatabaseError(error);
  },

  async release(id: number): Promise<void> {
    const { error } = await supabase.rpc('courier_release', { p_shipment_id: id });
    if (error) throw translateDatabaseError(error);
  },

  async update(id: number, status: ShipmentStatus, cityCode: string | null = null, note: string | null = null): Promise<void> {
    const { error } = await supabase.rpc('courier_update', {
      p_shipment_id: id,
      p_status: status,
      p_city_code: cityCode,
      p_note: note?.trim() || null,
    });
    if (error) throw translateDatabaseError(error);
  },

  /** Perubahan pengiriman yang terlihat kurir ini (tugas baru, diambil kurir lain, tugas saya). */
  subscribe(onChange: () => void): () => void {
    const channel = supabase
      .channel(uniqueTopic('courier-shipments'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shipments' }, onChange)
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
