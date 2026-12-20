# Week 13 — Performance & Memory

## 1. Cara mengukur

| Hal | Isi |
|---|---|
| Tanggal | 20 Desember 2026 |
| Build | **Build produksi web** (`npx expo export -p web`) yang dilayani server statis lokal — bukan mode dev yang memang lebih lambat. Baseline = kode sebelum Fase 10, sesudah = kode setelah Fase 10. |
| Perangkat | Chrome (headless) di laptop pengembang, viewport HP 390×844, **CPU diperlambat 4×** (`Emulation.setCPUThrottlingRate`) untuk meniru HP kelas menengah. |
| Alat | Chrome DevTools Protocol: `Performance.getMetrics` (JS heap, waktu skrip/tugas), `HeapProfiler.collectGarbage`, `requestAnimationFrame` untuk FPS, hitungan request jaringan, dan **pencatat render React** (hook React DevTools — logika sama dengan React Profiler: komponen dihitung bila benar-benar dirender pada commit itu). |
| Data | Database Supabase sungguhan (bersama web): 1 produk aktif, 3 TPS, 2 berita. Karena itu waktu startup didominasi jaringan ke Supabase. |

> **Catatan jujur:** prompt meminta pengukuran di HP yang sama (FPS peta, CPU/RAM Android Studio Profiler).
> HP belum tersedia di fase ini, jadi baseline diambil di web dengan CPU diperlambat. **Pengukuran ulang di HP
> (development build) dijadwalkan di Fase 11** memakai langkah di bagian 8, dan tabelnya ditambahkan ke dokumen ini.
> Peta (react-native-maps) tidak ada di web, jadi FPS peta hanya bisa diukur di HP.

## 2. Hasil: sebelum vs sesudah

| Metrik | Sebelum | Sesudah | Keterangan |
|---|---|---|---|
| Startup sampai Beranda siap (statistik + berita tampil), median 5× bergantian, cache hangat | 1.187 ms | 1.112 ms | Selisih dalam batas noise jaringan → **tidak berubah berarti** (Beranda memang tidak diubah). |
| Startup pertama (cache kosong) | 6.645 ms | 4.211 ms | Satu kali ukur, sangat dipengaruhi jaringan; hanya indikasi. |
| Scroll Beranda: frame tersendat (> 33 ms) selama 4 dtk | 0 | 0 | Mulus. FPS headless tidak dibatasi 60 Hz (±143), jadi yang dipakai adalah jumlah frame tersendat. |
| Waktu skrip selama scroll Beranda 4 dtk | 1.086 ms | 816 ms | Indikasi CPU lebih rendah (satu kali ukur). |
| JS heap setelah startup | 8,3 MB | 8,4 MB | Sama. |
| **Navigasi tab 10× (Beranda→Lokasi→Marketplace→Setoran→Akun)** | +0,4 MB | +0,4 MB | Heap stabil setelah GC → **tidak ada kebocoran memori**. Node DOM tetap 1.453. |
| **Request saat membuka Pesanan Saya / Wishlist / Keranjang / Produk Saya** | 2 | **1** | Muat ganda dihapus (`useReloadOnRefocus`). Notifikasi sudah 1 sejak awal. |
| Ketik 7 huruf di pencarian Marketplace | 1 request | 2 request | Debounce 400 → 300 ms sesuai prompt. Dengan CPU 4× lebih lambat, satu jeda antar-ketukan melewati 300 ms sehingga ada 1 request tambahan; tanpa debounce akan ada 7. |
| **Ukuran foto upload** (foto 4032×3024, 5,02 MB) | **gagal di web** (bug, lihat 5) | **88,6 KB**, 1080×810 JPEG | Dikecilkan ±98 %. Di Android/iOS jalur yang sama sudah mengecilkan sebelum Fase 10. |

## 3. Re-render (React Profiler) dan peran React Compiler

React Compiler aktif (`experiments.reactCompiler: true` di `app.json`). Compiler menambahkan memoisasi otomatis
saat build: elemen JSX dan nilai turunan disimpan, sehingga komponen anak tidak dirender ulang bila props-nya
tidak berubah — setara memberi `React.memo`/`useMemo`/`useCallback` di semua tempat, tanpa menulisnya manual.

Bukti dari profiling (mode dev, karena build produksi menghapus nama komponen):

| Skenario | Komponen yang render | Komponen yang **tidak** ikut render |
|---|---|---|
| 5 update GPS di Beranda (watchPosition aktif) | `HomeScreen` 5×, `LocationCard` 5×, `LocationReadout` 5× | `ImpactStats`, `NewsSection`, `NewsCard`, `WasteCategoryGrid`, `Hero`, `HomeHeader`, `FeatureList`, `CtaBanner`, `HomeFooter`, tab bar: **0×** |
| Mengetik 7 huruf di pencarian | `MarketplaceScreen` per ketukan (kotak input berubah) | `ProductCard` hanya 1× (saat hasil pencarian datang) |

Kesimpulan: tidak ada re-render berlebihan yang perlu `memo` manual. `memo` hanya dipakai pada item list
(`ProductCard`, `OrderCard`, `NewsCard`, baris notifikasi) karena FlatList memanggil `renderItem` untuk banyak item.

> Catatan metodologi: versi pertama pencatat render salah menghitung (menghitung subtree yang di-*bailout* React
> karena flag render lama masih menempel) sehingga tampak seolah `NewsCard`, `FeatureList`, dan tab bar ikut render.
> Pencatat diperbaiki memakai logika React DevTools (subtree yang anaknya tidak berubah dilewati) lalu diukur ulang.

## 4. Optimasi yang dikerjakan

**List (Task 02)**
- Semua daftar memakai `FlatList` dengan `keyExtractor` dan pengaturan bersama `src/constants/listPerformance.ts`:
  `initialNumToRender: 8`, `maxToRenderPerBatch: 8`, `windowSize: 7`, `removeClippedSubviews` (Android saja).
- **Pagination** `range()` Supabase + `onEndReached` (20 per halaman) di: Marketplace, **Pesanan Saya, Pesanan
  Masuk, Produk Saya** (baru), Notifikasi, Berita — memakai satu hook bersama `src/hooks/usePagedQuery.ts`
  (pola Week 9: `useEffect` + `AbortController`, hasil halaman lama diabaikan bila filter/tab berganti).
- `getItemLayout` dipakai bila ukuran item tetap: daftar berita horizontal di Beranda (lebar kartu tetap 260/320 px).
  Di daftar vertikal **tidak** dipakai karena tinggi item bergantung panjang teks (nama produk, isi notifikasi,
  alamat), sehingga tinggi tetap akan membuat posisi scroll meleset.
- Berita di Beranda kini `FlatList` horizontal (sebelumnya `.map()` di `ScrollView`).
- Debounce pencarian **300 ms** (`useDebouncedValue`): Marketplace & Pengguna (admin).
- **Muat ganda dihapus:** pola `useFocusEffect(() => reload())` ikut berjalan pada fokus pertama sehingga setiap
  layar daftar memuat data 2×. Diganti `useReloadOnRefocus` (hanya saat layar *kembali* difokuskan).
- Ringkasan Toko Saya menghitung produk aktif dengan `count` di server, bukan mengunduh semua produk.

**Memori (Task 03)** — audit semua listener/timer:

| Sumber | Pembersihan |
|---|---|
| Lokasi (`watchPositionAsync`) | dihentikan saat layar blur/app background; subscription yang selesai setelah unmount langsung di-`remove()` |
| Sensor kompas & goyang (`Magnetometer`/`Accelerometer`) | `useFocusEffect` → `subscription.remove()` saat blur; flag `cancelled` mencegah pasang listener setelah unmount |
| AppState (`useAppState`) | `subscription.remove()` |
| Notifikasi (respons, diterima, token) | `subscription.remove()` di cleanup `NotificationsBridge` |
| Auth Supabase (`onAuthStateChange`) | `subscription.unsubscribe()` |
| Request data | `AbortController.abort()` / `.abortSignal()` saat layar ditinggalkan atau filter berganti |
| Timer debounce & draf | `clearTimeout` di cleanup |
| ~~`setTimeout` di pull-to-refresh Pesanan Saya~~ | **dihapus** (satu-satunya timer tanpa cleanup; diganti status `refreshing` dari hook) |

Uji navigasi 10× (tabel di atas): heap +0,4 MB baik sebelum maupun sesudah → tidak ada listener yang menumpuk.

**Gambar & data**
- Semua gambar remote memakai `expo-image` dengan `cachePolicy="memory-disk"` + `recyclingKey` di list (gambar yang
  sudah tampil tidak diunduh ulang saat scroll bolak-balik) dan **placeholder** blurhash warna latar
  (`src/constants/images.ts`), sehingga tidak ada kotak kosong/kedip selama foto dimuat.
- Foto sebelum upload: sisi terpanjang **maks. 1080 px, JPEG kualitas 0,7** (`expo-image-manipulator`), dicek magic
  bytes JPEG dan batas 2 MB (`src/lib/supabase/storageService.ts`). Dipakai foto produk, avatar, foto bukti setoran,
  dan sampul berita.
- **Thumbnail Supabase tidak tersedia**: endpoint transformasi gambar menjawab `403 FeatureNotEnabled` (fitur
  paket berbayar). Karena itu list memakai gambar yang sudah dikompres saat upload. Catatan: foto produk yang
  diunggah lewat web tidak dikompres (contoh: PNG 1,65 MB) — disarankan web juga mengecilkan foto sebelum upload.

**Bukti pagination bertahap.** Daftar di database masih pendek (< 20), jadi untuk uji ukuran halaman diubah
sementara menjadi 1 lalu dikembalikan ke 20. Hasil: Notifikasi memuat 4 halaman berurutan (`offset` 0, 1, 2, 3)
lewat `onEndReached` dan menampilkan 4 baris; Pesanan Masuk tab Selesai memuat 2 halaman (2 pesanan); tidak ada
item ganda saat halaman digabung.

## 5. Bug yang ditemukan saat mengukur

Di web, `context.resize({ width: 1080, height: null })` dari `expo-image-manipulator` gagal
(`IndexSizeError: source height is zero or not a number`), sehingga **foto > 1080 px tidak bisa diunggah dari web**
(foto produk, avatar, bukti setoran, sampul berita). Diperbaiki dengan menghitung kedua sisi sendiri
(rasio tetap). Uji ulang: foto 4032×3024 (5,02 MB) → tersimpan 1080×810, 88,6 KB.

## 6. Tangkapan layar

Ringkasan hasil (dibuat dari file JSON hasil pengukuran, bukan diketik ulang):

![Hasil pengukuran sebelum vs sesudah](images/perf-hasil-pengukuran.png)

Beranda saat diukur (viewport HP, CPU 4× lebih lambat) — statistik dampak dari data nyata:

![Beranda saat pengukuran](images/perf-beranda-diukur.png)

## 7. Ringkasan untuk laporan

- Rendering sudah efisien berkat React Compiler (dibuktikan dengan profiling), jadi fokus optimasi ada pada
  **jaringan** (request ganda dihapus, pagination, count di server) dan **ukuran gambar** (−98 % per foto).
- Tidak ada kebocoran memori pada navigasi berulang.
- Startup tidak berubah berarti; waktunya didominasi jaringan ke Supabase.

## 8. Pengukuran di HP (Fase 11) — langkah

Dengan development build terpasang di HP Android yang sama untuk sebelum/sesudah:
1. `npx expo start` → buka aplikasi dev build → tekan `j` di terminal untuk **React Native DevTools** →
   tab *Performance* (rekam saat scroll Marketplace & peta) dan tab *Memory* (heap snapshot sebelum/sesudah
   navigasi 10×).
2. Menu developer (goyangkan HP / `m` di terminal) → **Perf Monitor** untuk FPS UI/JS saat scroll.
3. Android Studio → *Profiler* → pilih proses `com.letcycle.mobile` untuk CPU & RAM.
4. Catat waktu startup dari ikon ditekan sampai Beranda tampil (rata-rata 3×).
5. Tambahkan tabel "HP" + tangkapan layar ke bagian 2 dokumen ini.
