/** Pengiriman oleh kurir internal LetCycle (tabel shipments & shipment_events). */
export type ShipmentStatus = 'ready' | 'assigned' | 'picked_up' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'failed';

export interface ShipmentRow {
  id: number;
  order_id: number;
  order_code: string;
  kind: 'internal' | 'external';
  tracking_number: string;
  status: ShipmentStatus;
  courier_name: string | null;
  external_courier: string | null;
  external_tracking: string | null;
  origin_city_code: string | null;
  destination_city_code: string | null;
  current_city_code: string | null;
  /** numeric dikirim PostgREST sebagai string. */
  distance_km: number | string | null;
  item_count: number;
  billable_weight_kg: number | null;
  estimated_arrival: string | null;
  ready_at: string;
  assigned_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  updated_at: string;
}

export interface ShipmentEventRow {
  id: number;
  shipment_id: number;
  status: string;
  title: string;
  description: string;
  city_code: string | null;
  is_major: boolean;
  actor_role: 'seller' | 'courier' | 'buyer' | 'admin' | 'system';
  created_at: string;
}

export interface ShipmentDto {
  id: number;
  orderId: number;
  orderCode: string;
  kind: 'internal' | 'external';
  trackingNumber: string;
  status: ShipmentStatus;
  courierName: string | null;
  externalCourier: string | null;
  externalTracking: string | null;
  originCityCode: string | null;
  destinationCityCode: string | null;
  currentCityCode: string | null;
  /** Jarak garis lurus (perkiraan), bukan jarak jalan. */
  distanceKm: number | null;
  itemCount: number;
  billableWeightKg: number | null;
  /** Tanggal perkiraan tiba (YYYY-MM-DD) dari aturan zona di database. */
  estimatedArrival: string | null;
  readyAt: string;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  updatedAt: string;
}

export interface ShipmentEventDto {
  id: number;
  status: string;
  title: string;
  description: string;
  cityCode: string | null;
  isMajor: boolean;
  createdAt: string;
}

/** Detail tugas untuk kurir. pickup/dropoff hanya ada setelah tugas diambil kurir itu. */
export interface CourierTaskDto {
  id: number;
  trackingNumber: string;
  orderCode: string;
  status: ShipmentStatus;
  originCityCode: string | null;
  destinationCityCode: string | null;
  currentCityCode: string | null;
  distanceKm: number | null;
  itemCount: number;
  billableWeightKg: number | null;
  estimatedArrival: string | null;
  readyAt: string;
  mine: boolean;
  pickup: CourierStop | null;
  dropoff: CourierStop | null;
  items: { name: string; qty: number }[];
}

export interface CourierStop {
  name: string;
  phone: string | null;
  address: string | null;
  city?: string | null;
  latitude: number | null;
  longitude: number | null;
  /** false = titik pusat kota (pin belum dipasang). */
  exact: boolean;
}

export interface AdminCourierDto {
  id: string;
  email: string;
  fullName: string;
  status: 'active' | 'suspended';
  isCourier: boolean;
  isActive: boolean;
  tasksDone: number;
}

export const SHIPMENT_STATUS_LABEL: Record<ShipmentStatus, string> = {
  ready: 'Menunggu kurir',
  assigned: 'Kurir menuju penjual',
  picked_up: 'Dijemput kurir',
  in_transit: 'Dalam perjalanan',
  out_for_delivery: 'Sedang diantar',
  delivered: 'Terkirim',
  failed: 'Pengantaran tertunda',
};
