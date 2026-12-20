import type { DepositStatus } from '@/shared/types/supabase';

export type { DepositStatus };

/** Data setoran yang dipakai UI (hasil mapping dari baris deposits + relasinya). */
export interface DepositDto {
  id: string;
  categoryId: number;
  categoryName: string;
  weightKg: number;
  note: string | null;
  status: DepositStatus;
  /** Rupiah, dihitung database (berat x harga per kg). */
  estimatedValue: number;
  tpsName: string | null;
  /** Ada foto bukti sampah (bucket privat deposit-photos). */
  hasPhoto: boolean;
  createdAt: string;
}

export interface CreateDepositRequest {
  categoryId: number;
  weightKg: number;
  tpsLocationId?: number | null;
  note?: string;
}
