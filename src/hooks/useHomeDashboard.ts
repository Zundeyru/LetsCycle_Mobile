import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import { useNearestTps } from '@/hooks/useNearestTps';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { supabaseHomeDataSource, type ContributionSummary, type HomeDataSource } from '@/lib/home/homeDataSource';
import type { Coordinate } from '@/lib/location/distance';
import { errorMessage } from '@/shared/errors';
import type { DepositDto } from '@/shared/types/deposits';
import type { NewsSummaryDto } from '@/shared/types/news';
import type { TpsDto } from '@/shared/types/tps';
import type { WasteCategoryDto } from '@/shared/types/wasteCategories';
import { useAppStore } from '@/store/appStore';
import { logger } from '@/lib/logger';

/** `idle`: bagian tidak dimuat (mis. data pribadi untuk tamu). */
export type SectionStatus = 'idle' | 'loading' | 'success' | 'error';

export interface Section<T> {
  status: SectionStatus;
  data: T | null;
  error: string | null;
}

interface HomeData {
  summary: ContributionSummary;
  lastDeposit: DepositDto | null;
  activeOrders: number;
  tps: TpsDto[];
  prices: WasteCategoryDto[];
  latestNews: NewsSummaryDto | null;
}

export type HomeSectionKey = keyof HomeData;
type Sections = { [K in HomeSectionKey]: Section<HomeData[K]> };
type Loaders = { [K in HomeSectionKey]: ((signal: AbortSignal) => Promise<HomeData[K]>) | null };

const USER_KEYS: HomeSectionKey[] = ['summary', 'lastDeposit', 'activeOrders'];
const ALL_KEYS: HomeSectionKey[] = [...USER_KEYS, 'tps', 'prices', 'latestNews'];

const FALLBACK_ERROR: Record<HomeSectionKey, string> = {
  summary: 'Kontribusi belum bisa dimuat.',
  lastDeposit: 'Setoran terakhir belum bisa dimuat.',
  activeOrders: 'Jumlah pesanan belum bisa dimuat.',
  tps: 'Daftar TPS belum bisa dimuat.',
  prices: 'Harga sampah belum bisa dimuat.',
  latestNews: 'Berita belum bisa dimuat.',
};

function initialSections(userId: string | null): Sections {
  const section = (personal: boolean) => ({
    status: personal && !userId ? ('idle' as const) : ('loading' as const),
    data: null,
    error: null,
  });
  return {
    summary: section(true),
    lastDeposit: section(true),
    activeOrders: section(true),
    tps: section(false),
    prices: section(false),
    latestNews: section(false),
  };
}

function loadersFor(source: HomeDataSource, userId: string | null): Loaders {
  return {
    summary: userId ? (signal) => source.summary(userId, signal) : null,
    lastDeposit: userId ? (signal) => source.lastDeposit(userId, signal) : null,
    activeOrders: userId ? (signal) => source.activeOrders(userId, signal) : null,
    tps: (signal) => source.tps(signal),
    prices: (signal) => source.prices(signal),
    latestNews: (signal) => source.latestNews(signal),
  };
}

/**
 * Data Beranda. Semua bagian diambil PARALEL dengan Promise.allSettled (Week 9): satu bagian gagal
 * tidak menggagalkan bagian lain, dan setiap bagian punya status loading / kosong / error sendiri.
 *
 * - Request dibatalkan (AbortController) saat Beranda ditinggalkan, lalu dimuat ulang diam-diam saat kembali.
 * - Kembali dari background > 60 detik -> muat ulang (AppState, Week 12).
 * - `coordinate` dipakai untuk mengurutkan TPS terdekat; tanpa izin lokasi daftar tetap tampil tanpa jarak.
 */
export function useHomeDashboard(coordinate: Coordinate | null, source: HomeDataSource = supabaseHomeDataSource) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const unreadCount = useAppStore((state) => state.unreadCount);
  const [sections, setSections] = useState<Sections>(() => initialSections(userId));
  const [loadedUserId, setLoadedUserId] = useState(userId);
  const [refreshing, setRefreshing] = useState(false);
  const controllers = useRef(new Map<HomeSectionKey, AbortController>());

  // Ganti akun / keluar: kosongkan data akun lama saat render (bukan di efek).
  if (userId !== loadedUserId) {
    setLoadedUserId(userId);
    setSections(initialSections(userId));
  }

  /**
   * Ambil bagian-bagian tertentu secara PARALEL. Tiap bagian ditampilkan begitu permintaannya selesai
   * (bukan menunggu bagian paling lambat): uji B3 membuktikan satu request menggantung sebelumnya
   * menahan seluruh Beranda. State hanya diubah setelah await dan bila request belum dibatalkan.
   * Promise.allSettled tetap dipakai untuk menunggu semuanya selesai (indikator tarik-untuk-muat-ulang).
   */
  const fetchSections = useCallback(
    async (keys: HomeSectionKey[]) => {
      const loaders = loadersFor(source, userId);
      const jobs = keys.flatMap((key) => {
        const load = loaders[key];
        if (!load) return [];
        controllers.current.get(key)?.abort();
        const controller = new AbortController();
        controllers.current.set(key, controller);
        const settle = (update: (previous: Section<unknown>) => Section<unknown>) => {
          if (controller.signal.aborted) return;
          if (controllers.current.get(key) === controller) controllers.current.delete(key);
          setSections((previous) => ({ ...previous, [key]: update(previous[key]) }) as Sections);
        };
        const promise = (load(controller.signal) as Promise<HomeData[HomeSectionKey]>).then(
          (data) => settle(() => ({ status: 'success', data, error: null })),
          (reason: unknown) =>
            settle((previous) => {
              if (previous.status === 'success') {
                // Muat ulang diam-diam gagal: data lama tetap tampil.
                logger.warn(`Gagal memuat ulang ${key}:`, reason);
                return previous;
              }
              logger.warn(`Gagal memuat ${key}:`, reason);
              return { status: 'error', data: null, error: errorMessage(reason, FALLBACK_ERROR[key]) };
            }),
        );
        return [promise];
      });
      await Promise.allSettled(jobs);
    },
    [source, userId],
  );

  // Muat awal + setiap kali akun berganti.
  useEffect(() => {
    void fetchSections(ALL_KEYS);
  }, [fetchSections]);

  // Beranda ditinggalkan: batalkan request yang masih berjalan.
  useFocusEffect(
    useCallback(() => {
      const active = controllers.current;
      return () => {
        active.forEach((controller) => controller.abort());
        active.clear();
      };
    }, []),
  );

  const reload = useCallback(() => void fetchSections(ALL_KEYS), [fetchSections]);
  useReloadOnRefocus(reload);
  useRefreshOnForeground(reload);

  /** Tarik untuk memuat ulang semua bagian. */
  const refresh = useCallback(async () => {
    setRefreshing(true);
    await fetchSections(ALL_KEYS);
    setRefreshing(false);
  }, [fetchSections]);

  /** Tombol "Coba lagi" di satu bagian. */
  const retry = useCallback(
    (key: HomeSectionKey) => {
      setSections((previous) => ({ ...previous, [key]: { status: 'loading', data: null, error: null } }));
      void fetchSections([key]);
    },
    [fetchSections],
  );

  const { rankedPoints } = useNearestTps(coordinate, sections.tps.data ?? []);
  /** Semua TPS aktif (untuk geofence); `nearbyTps` hanya 3 teratas untuk kartu Beranda. */
  const allTps = sections.tps.data ?? [];
  const nearbyTps: Section<typeof rankedPoints> = { ...sections.tps, data: sections.tps.data ? rankedPoints.slice(0, 3) : null };

  const loading = ALL_KEYS.some((key) => sections[key].status === 'loading');
  const failed = ALL_KEYS.filter((key) => sections[key].status === 'error');

  return {
    summary: sections.summary,
    lastDeposit: sections.lastDeposit,
    nearbyTps,
    allTps,
    prices: sections.prices,
    latestNews: sections.latestNews,
    activeOrders: sections.activeOrders.data ?? 0,
    unreadCount,
    /** Gabungan: `loading` bila masih ada bagian yang dimuat, `error` bila ada bagian yang gagal. */
    status: loading ? 'loading' : failed.length ? 'error' : 'success',
    error: failed.length ? failed.map((key) => FALLBACK_ERROR[key]).join(' ') : null,
    refreshing,
    refresh,
    retry,
  } as const;
}
