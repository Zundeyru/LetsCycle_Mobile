import { Platform } from 'react-native';

/**
 * Pengaturan FlatList bersama (Week 13):
 * - initialNumToRender: cukup untuk mengisi satu layar pertama, sisanya menyusul.
 * - maxToRenderPerBatch + windowSize: batasi jumlah item yang dirender di luar layar (hemat memori).
 * - removeClippedSubviews: lepaskan tampilan di luar layar dari hierarki native. Hanya Android; di iOS
 *   dapat membuat item kosong sesaat, di web tidak berpengaruh.
 * getItemLayout TIDAK dipakai: tinggi item di aplikasi ini bergantung pada panjang teks (nama produk,
 * isi notifikasi, alamat), sehingga tinggi tetap akan membuat posisi scroll meleset.
 */
export const LIST_PERFORMANCE = {
  initialNumToRender: 8,
  maxToRenderPerBatch: 8,
  windowSize: 7,
  removeClippedSubviews: Platform.OS === 'android',
  onEndReachedThreshold: 0.5,
} as const;

/** Ukuran halaman untuk range() Supabase. */
export const PAGE_SIZE = 20;
