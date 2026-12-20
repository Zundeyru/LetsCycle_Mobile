import { DepositService } from '@/lib/supabase/depositService';
import { NewsService } from '@/lib/supabase/newsService';
import { OrderService } from '@/lib/supabase/orderService';
import { TpsService } from '@/lib/supabase/tpsService';
import { WasteCategoryService } from '@/lib/supabase/wasteCategoryService';
import type { DepositDto } from '@/shared/types/deposits';
import type { NewsSummaryDto } from '@/shared/types/news';
import type { OrderStatus } from '@/shared/types/supabase';
import type { TpsDto } from '@/shared/types/tps';
import type { WasteCategoryDto } from '@/shared/types/wasteCategories';

/** Kontribusi user dari setoran berstatus `completed` saja. */
export interface ContributionSummary {
  totalKg: number;
  count: number;
  totalValue: number;
}

/** Pesanan yang masih berjalan: belum bayar, dikemas, dikirim. */
export const ACTIVE_ORDER_STATUSES: OrderStatus[] = ['unpaid', 'paid', 'packed', 'shipped'];

/**
 * Sumber data Beranda. UI hanya mengenal interface ini, jadi implementasinya bisa diganti
 * (mis. data uji / backend lain) tanpa mengubah komponen.
 */
export interface HomeDataSource {
  summary(userId: string, signal: AbortSignal): Promise<ContributionSummary>;
  lastDeposit(userId: string, signal: AbortSignal): Promise<DepositDto | null>;
  activeOrders(userId: string, signal: AbortSignal): Promise<number>;
  tps(signal: AbortSignal): Promise<TpsDto[]>;
  prices(signal: AbortSignal): Promise<WasteCategoryDto[]>;
  latestNews(signal: AbortSignal): Promise<NewsSummaryDto | null>;
}

/** Implementasi Supabase (database yang sama dengan web). */
export const supabaseHomeDataSource: HomeDataSource = {
  summary: (userId, signal) => DepositService.completedSummary(userId, signal),
  lastDeposit: (userId, signal) => DepositService.latest(userId, signal),
  activeOrders: (userId, signal) => OrderService.countAsBuyer(userId, ACTIVE_ORDER_STATUSES, signal),
  tps: (signal) => TpsService.list(signal),
  prices: async (signal) => (await WasteCategoryService.list(signal)).slice(0, 3),
  latestNews: async (signal) => (await NewsService.listPublished(0, 1, signal)).items[0] ?? null,
};
