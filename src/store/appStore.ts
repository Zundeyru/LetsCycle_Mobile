import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import type { ProductFormValues } from '@/shared/types/shop';
import { logger } from '@/lib/logger';

/**
 * Store global aplikasi (Week 12) dengan Zustand.
 *
 * - Auth & profil tetap di AuthContext (Context API, sumber kebenaran sesi).
 * - Store ini: state UI lintas layar (jumlah keranjang, notifikasi belum dibaca) +
 *   data NON-RAHASIA yang dipersist ke AsyncStorage (preferensi, draf form, filter Marketplace).
 * - Token/sesi TIDAK pernah disimpan di sini; supabase-js menyimpannya di SecureStore (lihat lib/supabase).
 */

export interface Preferences {
  /** Banner + notifikasi saat masuk area TPS. */
  geofenceEnabled: boolean;
  /** null = pakai radius masing-masing TPS dari database. */
  geofenceRadiusM: number | null;
  /** orders/deposits/news = push dari server (disinkronkan ke push_tokens.prefs); geofence = notifikasi lokal. */
  notify: { orders: boolean; deposits: boolean; geofence: boolean; news: boolean };
  marketplaceLayout: 'grid' | 'list';
}

export interface DepositDraft {
  categoryId: number | null;
  weightText: string;
  tpsLocationId: number | null;
  note: string;
}

/** Objek biasa (bukan null/array) — untuk memvalidasi data dari AsyncStorage. */
function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export interface MarketplaceFilter {
  search: string;
  categoryId: number | null;
}

/** Status pendaftaran perangkat untuk push (Week 11). Tidak dipersist. */
export type PushStatus =
  | { state: 'idle' }
  | { state: 'registered'; token: string }
  | { state: 'denied' }
  | { state: 'unsupported'; reason: string }
  | { state: 'error'; reason: string };

export const DEFAULT_PREFERENCES: Preferences = {
  geofenceEnabled: true,
  geofenceRadiusM: null,
  notify: { orders: true, deposits: true, geofence: true, news: true },
  marketplaceLayout: 'grid',
};

interface AppStore {
  /** true setelah data AsyncStorage selesai dibaca (hydration). */
  hydrated: boolean;
  cartCount: number;
  unreadCount: number;
  preferences: Preferences;
  /** Draf per akun (key = user id) agar tidak tercampur bila HP dipakai bergantian. */
  depositDrafts: Record<string, DepositDraft>;
  productDrafts: Record<string, ProductFormValues>;
  marketplaceFilter: MarketplaceFilter;
  /** Penjelasan izin notifikasi sudah pernah ditampilkan (tidak ditanya berulang-ulang). */
  pushPromptSeen: boolean;
  /** Akun yang baru dikonfirmasi & belum melihat layar Selamat datang (muncul sekali, tahan tutup-buka aplikasi). */
  welcomePendingFor: string | null;
  /** Pengguna memilih "Lihat-lihat dulu sebagai tamu" di layar awal (tidak ditanya lagi sampai logout). */
  guestMode: boolean;
  pushStatus: PushStatus;

  setPushPromptSeen(seen: boolean): void;
  setWelcomePendingFor(userId: string | null): void;
  setGuestMode(guestMode: boolean): void;
  setPushStatus(status: PushStatus): void;
  setCartCount(count: number): void;
  setUnreadCount(count: number): void;
  setPreferences(patch: Partial<Preferences>): void;
  setNotifyPreference(key: keyof Preferences['notify'], value: boolean): void;
  saveDepositDraft(userId: string, draft: DepositDraft | null): void;
  saveProductDraft(userId: string, draft: ProductFormValues | null): void;
  setMarketplaceFilter(filter: MarketplaceFilter): void;
  clearSavedData(): void;
  /** Dipanggil saat logout: buang state milik sesi (angka badge). Draf tetap tersimpan per akun. */
  resetSession(): void;
}

/** Saat web di-render statis di server (Node) tidak ada localStorage: pakai penyimpanan kosong. */
const noopStorage: StateStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
const storage = createJSONStorage(() => (Platform.OS === 'web' && typeof window === 'undefined' ? noopStorage : AsyncStorage));

function withoutKey<T>(record: Record<string, T>, key: string): Record<string, T> {
  const next = { ...record };
  delete next[key];
  return next;
}

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      hydrated: false,
      cartCount: 0,
      unreadCount: 0,
      preferences: DEFAULT_PREFERENCES,
      depositDrafts: {},
      productDrafts: {},
      marketplaceFilter: { search: '', categoryId: null },
      pushPromptSeen: false,
      welcomePendingFor: null,
      guestMode: false,
      pushStatus: { state: 'idle' },

      setPushPromptSeen: (pushPromptSeen) => set({ pushPromptSeen }),
      setWelcomePendingFor: (welcomePendingFor) => set({ welcomePendingFor }),
      setGuestMode: (guestMode) => set({ guestMode }),
      setPushStatus: (pushStatus) => set({ pushStatus }),
      setCartCount: (cartCount) => set({ cartCount }),
      setUnreadCount: (unreadCount) => set({ unreadCount }),
      setPreferences: (patch) => set((state) => ({ preferences: { ...state.preferences, ...patch } })),
      setNotifyPreference: (key, value) =>
        set((state) => ({ preferences: { ...state.preferences, notify: { ...state.preferences.notify, [key]: value } } })),
      saveDepositDraft: (userId, draft) =>
        set((state) => ({ depositDrafts: draft ? { ...state.depositDrafts, [userId]: draft } : withoutKey(state.depositDrafts, userId) })),
      saveProductDraft: (userId, draft) =>
        set((state) => ({ productDrafts: draft ? { ...state.productDrafts, [userId]: draft } : withoutKey(state.productDrafts, userId) })),
      setMarketplaceFilter: (marketplaceFilter) => set({ marketplaceFilter }),
      clearSavedData: () =>
        set({ depositDrafts: {}, productDrafts: {}, marketplaceFilter: { search: '', categoryId: null }, preferences: DEFAULT_PREFERENCES }),
      // Setelah logout layar awal (Masuk / Daftar / Tamu) muncul lagi.
      resetSession: () => set({ cartCount: 0, unreadCount: 0, pushStatus: { state: 'idle' }, guestMode: false }),
    }),
    {
      name: 'letcycle-app-state',
      version: 1,
      storage,
      // Hanya data non-rahasia yang ditulis ke AsyncStorage; angka badge selalu diambil ulang dari server.
      partialize: (state) => ({
        preferences: state.preferences,
        depositDrafts: state.depositDrafts,
        productDrafts: state.productDrafts,
        marketplaceFilter: state.marketplaceFilter,
        pushPromptSeen: state.pushPromptSeen,
        welcomePendingFor: state.welcomePendingFor,
        guestMode: state.guestMode,
      }),
      // Data lama tanpa field baru tetap valid: gabungkan dengan nilai default.
      // Week 14: data tersimpan yang RUSAK (mis. diubah manual / versi lama) dikembalikan ke nilai bawaan,
      // bukan membuat layar crash berulang (terbukti: marketplaceFilter = null -> Marketplace crash).
      merge: (persisted, current) => {
        const saved = (isRecord(persisted) ? persisted : {}) as Partial<AppStore>;
        const filter = saved.marketplaceFilter;
        const validFilter =
          isRecord(filter) && typeof filter.search === 'string' && (filter.categoryId === null || typeof filter.categoryId === 'number');
        return {
          ...current,
          preferences: {
            ...DEFAULT_PREFERENCES,
            ...(isRecord(saved.preferences) ? saved.preferences : {}),
            notify: { ...DEFAULT_PREFERENCES.notify, ...(isRecord(saved.preferences?.notify) ? saved.preferences.notify : {}) },
          },
          depositDrafts: isRecord(saved.depositDrafts) ? saved.depositDrafts : current.depositDrafts,
          productDrafts: isRecord(saved.productDrafts) ? saved.productDrafts : current.productDrafts,
          marketplaceFilter: validFilter ? (filter as MarketplaceFilter) : current.marketplaceFilter,
          pushPromptSeen: typeof saved.pushPromptSeen === 'boolean' ? saved.pushPromptSeen : current.pushPromptSeen,
          welcomePendingFor: typeof saved.welcomePendingFor === 'string' ? saved.welcomePendingFor : null,
          guestMode: saved.guestMode === true,
        };
      },
      onRehydrateStorage: () => (_state, error) => {
        if (error) logger.warn('Data tersimpan tidak terbaca, memakai bawaan:', error);
        useAppStore.setState({ hydrated: true });
      },
    },
  ),
);
