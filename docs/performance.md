# Performa & Memori

## 1. Cara mengukur

| Hal | Isi |
|---|---|
| Tanggal | 20 Desember 2026 (baseline & sesudah); **uji ulang** 20 Desember 2026 malam, setelah revisi Beranda |
| Build | **Build produksi web** (`npx expo export -p web`) yang dilayani server statis lokal — bukan mode dev yang memang lebih lambat. Baseline = kode sebelum Fase 10, sesudah = kode setelah Fase 10. |
| Perangkat | Chrome (headless) di laptop pengembang, viewport HP 390×844, **CPU diperlambat 4×** (`Emulation.setCPUThrottlingRate`) untuk meniru HP kelas menengah. |
| Alat | Chrome DevTools Protocol: `Performance.getMetrics` (JS heap, waktu skrip/tugas), `HeapProfiler.collectGarbage`, `requestAnimationFrame` untuk FPS, hitungan request jaringan, dan **pencatat render React** (hook React DevTools — logika sama dengan React Profiler: komponen dihitung bila benar-benar dirender pada commit itu). |
| Data | Database Supabase sungguhan (bersama web): 1 produk aktif, 3 TPS, 2 berita. Karena itu waktu startup didominasi jaringan ke Supabase. |

> **Catatan jujur:** prompt meminta pengukuran di HP yang sama (FPS peta, CPU/RAM Android Studio Profiler).
> HP belum tersedia di fase ini, jadi baseline diambil di web dengan CPU diperlambat. **Pengukuran ulang di HP
> (development build) dijadwalkan di Fase 11** memakai langkah di bagian 8, dan tabelnya ditambahkan ke dokumen ini.
> Peta (react-native-maps) tidak ada di web, jadi FPS peta hanya bisa diukur di HP.

## 2. Hasil: sebelum vs sesudah vs uji ulang

| Metrik | Sebelum | Sesudah | **Uji ulang (20 Des 2026)** | Keterangan |
|---|---|---|---|---|
| Startup sampai Beranda siap, median bergantian, cache hangat | 1.187 ms | 1.112 ms | **1.289 ms** | Uji ulang: median 9× bergantian A/B. Beranda baru menunggu **3** request paralel (TPS, harga, berita), dulu 2. Sebelum perbaikan skeleton (bagian 5) 1.430 ms. Sebaran jaringan hari itu lebar (1.184–2.060 ms), jadi sisa selisih ±180 ms bukan regresi kode. |
| Startup pertama (cache kosong) | 6.645 ms | 4.211 ms | 4.058 ms | Satu kali ukur; hanya indikasi. |
| Scroll Beranda: frame tersendat (> 33 ms) selama 4 dtk | 0 | 0 | **0** | Uji ulang Chrome terkunci 60 FPS (241 frame / 4 dtk). |
| Waktu skrip selama scroll Beranda 4 dtk | 1.086 ms | 816 ms | 525 ms | Beranda baru lebih pendek (tinggi gulir 1.162 px vs 3.657 px). |
| Scroll Lokasi (daftar TPS + kompas; peta native tidak ada di web) | – | – | 0 tersendat, skrip 430 ms | Baru diukur saat uji ulang. |
| Scroll Marketplace | tidak terukur | tidak terukur | tidak terukur | Hanya **1 produk aktif**, halaman tidak bisa digulir. FPS Marketplace & peta diukur di HP (bagian 8). |
| JS heap setelah startup | 8,3 MB | 8,4 MB | **8,3 MB** | Sama. |
| **Navigasi tab 10× (Beranda→Lokasi→Marketplace→Setoran→Akun)** | +0,4 MB | +0,4 MB | **+0,5 MB** | Stabil setelah GC → tidak ada kebocoran. Node DOM 323. |
| **Buka–tutup 10×: Lokasi / Marketplace / Setoran** | – | – | **12,8 → 12,8 MB** (ketiganya) | Heap setelah GC dicatat tiap 2 putaran: datar, Δ 0 MB. |
| **Background ↔ foreground 5×** | – | – | **1 request per event** | Lihat bagian 2a. |
| Request saat membuka Pesanan Saya / Wishlist / Keranjang / Produk Saya | 2 | **1** | – | Kode tidak berubah sejak Fase 10. |
| Ketik 7 huruf di pencarian Marketplace | 1 request | 2 request | 2 request | Sama dengan sesudah optimasi (debounce 300 ms). |
| **Ukuran foto upload** (foto 4032×3024, 5,02 MB) | **gagal di web** (bug, lihat 5) | **88,6 KB**, 1080×810 JPEG | – | `storageService` tidak berubah; foto avatar uji (bagian 2a) tersimpan 6,4 KB. |

### 2a. Uji ulang Bagian A (performa + regresi fitur sebelumnya)

Semua uji di **build produksi web** yang sama, profil Chrome bersih per skrip, tanpa error JS:

| Uji | Hasil |
|---|---|
| Background ↔ foreground 5× (AppState disimulasikan lewat `visibilitychange`) | Tiap kembali ke depan: **tepat 1** request badge notifikasi (tidak ada listener ganda); saat background **0** `watchPosition` aktif, kembali tepat **1**; background < 60 dtk tidak memuat ulang Beranda (0 request), > 60 dtk memuat ulang **tepat 1×**. 9/9 |
| Regresi fitur sebelumnya: guard + returnTo, Setoran GET/refresh/error offline, ringkasan agregat, draf tersimpan setelah restart, kamera → foto bukti Setoran, 401 → keluar otomatis, logout | 17/17 |
| Lokasi: izin, GPS + akurasi, urutan jarak, geofence masuk/pindah/keluar, watch berhenti saat blur & hidup lagi, Setor di sini → login → TPS terpilih | 20/20 |
| Notifikasi: daftar, badge, ketuk → detail pesanan, tandai dibaca (status baca dikembalikan setelah uji) | 11/11 |
| Beranda baru: tamu/user, semua tautan & menu, Wishlist di Marketplace | 24/24 |
| Setoran POST/PATCH | Diuji 20 Des 22.15 (setoran 1,5 kg tercatat, ditandai Selesai). Tidak diulang agar tidak menambah data uji. |
| Push sungguhan, kompas, goyang | Butuh HP (sensor tidak ada di web) → QA Fase 11. |

## 3. Re-render (React Profiler) dan peran React Compiler

React Compiler aktif (`experiments.reactCompiler: true` di `app.json`). Compiler menambahkan memoisasi otomatis
saat build: elemen JSX dan nilai turunan disimpan, sehingga komponen anak tidak dirender ulang bila props-nya
tidak berubah — setara memberi `React.memo`/`useMemo`/`useCallback` di semua tempat, tanpa menulisnya manual.

Bukti dari profiling (mode dev, karena build produksi menghapus nama komponen):

| Skenario | Komponen yang render | Komponen yang **tidak** ikut render |
|---|---|---|
| 5 update GPS di Beranda **lama** (Fase 10) | `HomeScreen` 5×, `LocationCard` 5×, `LocationReadout` 5× | `ImpactStats`, `NewsSection`, `NewsCard`, `WasteCategoryGrid`, `Hero`, `HomeHeader`, `FeatureList`, `CtaBanner`, `HomeFooter`, tab bar: **0×** |
| 5 update GPS di Beranda **baru**, uji ulang — sebelum perbaikan | `HomeScreen` 5×, `NearbyTpsCard` 5×, `TpsRow` 15×, **`ContributionCard` 5×, `WastePriceCard` 5×, `NewsPreviewCard` 5×** (berlebih) | `HomeHeader`, `QuickActions`, tab bar: 0× |
| 5 update GPS di Beranda **baru** — sesudah perbaikan (bagian 5) | `HomeScreen` 5×, `NearbyTpsCard` 5×, `TpsRow` 15× (jarak memang berubah) | `ContributionCard`, `WastePriceCard`, `NewsPreviewCard`, `HomeHeader`, `QuickActions`, tab bar: **0×** |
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
  (pola daftar data: `useEffect` + `AbortController`, hasil halaman lama diabaikan bila filter/tab berganti).
- `getItemLayout` dipakai bila ukuran item tetap: daftar berita horizontal di Beranda (lebar kartu tetap 260/320 px).
  Di daftar vertikal **tidak** dipakai karena tinggi item bergantung panjang teks (nama produk, isi notifikasi,
  alamat), sehingga tinggi tetap akan membuat posisi scroll meleset.
- Berita di Beranda kini `FlatList` horizontal (sebelumnya `.map()` di `ScrollView`). Setelah revisi Beranda, bagian ini
  diganti satu kartu berita terbaru (tidak ada daftar panjang lagi di Beranda).
- **Riwayat Setoran** (uji ulang): sebelumnya memuat sampai 200 baris sekaligus. Sekarang 20 per halaman
  (`DepositService.page` + `onEndReached`), dan ringkasan kg/estimasi diambil dari query agregat setoran `completed`
  sehingga tetap benar walau belum semua halaman dimuat.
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

**Ditemukan saat uji ulang (semuanya sudah diperbaiki dan diukur ulang):**

1. **Skeleton Beranda: ±15 animasi sekaligus.** Tiap `SkeletonBlock` menjalankan `Animated.loop` sendiri; di web
   (tanpa native driver) semuanya berjalan di thread JS tepat saat data dirender. Sekarang satu animasi bersama yang
   hidup hanya selama ada skeleton tampil. Startup A/B bergantian: 1.430 → **1.289 ms**.
2. **Re-render berlebih di Beranda baru.** Callback `() => dashboard.retry(...)` menangkap objek `dashboard` yang
   dibuat baru tiap render, sehingga React Compiler menganggap props kartu berubah. Hasil hook diurai per bagian;
   kartu yang datanya tetap kini 0× render saat GPS berubah (tabel bagian 3).
3. **Form Setoran dipasang ulang saat riwayat selesai dimuat.** Saat memuat, form dirender di `View` biasa lalu
   pindah ke header `FlatList` → kolom berat kehilangan fokus dan di HP keyboard menutup sendiri bila user sudah
   mulai mengetik. Dibuktikan dengan latensi jaringan 1,5 dtk: build lama fokus hilang, build baru fokus bertahan.
   Sekarang `FlatList` selalu dirender dan status loading/error tampil di dalamnya.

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
- **Uji ulang (setelah revisi Beranda):** tidak ada kebocoran memori (buka–tutup 10× datar, navigasi +0,5 MB), tidak
  ada listener ganda (1 efek per event AppState), seluruh regresi lolos. Tiga masalah baru ditemukan dan diperbaiki
  (bagian 5), termasuk satu bug fokus/keyboard di form Setoran.

## 8. Pengukuran di HP (Fase 11) — langkah

Dengan development build terpasang di HP Android yang sama untuk sebelum/sesudah:
1. `npx expo start` → buka aplikasi dev build → tekan `j` di terminal untuk **React Native DevTools** →
   tab *Performance* (rekam saat scroll Marketplace & peta) dan tab *Memory* (heap snapshot sebelum/sesudah
   navigasi 10×).
2. Menu developer (goyangkan HP / `m` di terminal) → **Perf Monitor** untuk FPS UI/JS saat scroll.
3. Android Studio → *Profiler* → pilih proses `com.letcycle.mobile` untuk CPU & RAM.
4. Catat waktu startup dari ikon ditekan sampai Beranda tampil (rata-rata 3×).
5. Tambahkan tabel "HP" + tangkapan layar ke bagian 2 dokumen ini.
