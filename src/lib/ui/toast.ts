import { create } from 'zustand';

export type ToastKind = 'success' | 'info' | 'error';

interface ToastState {
  /** `id` berubah tiap pesan baru agar pesan yang sama dua kali tetap muncul ulang. */
  current: { id: number; message: string; kind: ToastKind } | null;
  show(message: string, kind?: ToastKind): void;
  hide(id: number): void;
}

let nextId = 1;

/** Pesan singkat di bawah layar (Week 14): sukses / info / galat ringan. Ditampilkan `ToastHost` di root layout. */
export const useToastStore = create<ToastState>((set) => ({
  current: null,
  show: (message, kind = 'info') => set({ current: { id: nextId++, message, kind } }),
  hide: (id) => set((state) => (state.current?.id === id ? { current: null } : state)),
}));

/** Pemanggilan dari luar komponen, mis. `toast.success('Produk disimpan')`. */
export const toast = {
  success: (message: string) => useToastStore.getState().show(message, 'success'),
  info: (message: string) => useToastStore.getState().show(message, 'info'),
  error: (message: string) => useToastStore.getState().show(message, 'error'),
};
