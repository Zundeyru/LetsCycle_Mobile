# LetCycle Mobile

**LetCycle** adalah aplikasi mobile untuk mengelola sampah rumah tangga dari awal sampai akhir: memilah, menyetor ke
TPS atau bank sampah terdekat, melihat estimasi uang dari setoran, dan berjual beli produk daur ulang.

**Masalah yang diselesaikan.** Banyak warga sebenarnya mau memilah sampah, tetapi tidak tahu harus menyetor ke mana,
berapa nilainya, dan siapa yang mau membeli hasil olahannya. Informasi TPS, harga sampah, dan pasar produk daur ulang
tersebar dan sulit dijangkau dari HP.

**Target pengguna.**
- Warga/rumah tangga yang ingin menyetor sampah terpilah dan melihat kontribusinya.
- UMKM dan pengrajin produk daur ulang yang ingin berjualan tanpa membuat toko online sendiri.
- Pengelola LetCycle (admin) yang mengatur berita, titik TPS, kurir, tarif, dan penarikan saldo.

Aplikasi ini memakai backend **Supabase yang sama dengan LetCycle Web**, jadi akun, produk, pesanan, setoran, berita,
dan TPS tersinkron di kedua platform.

## Tech Stack

| Bagian | Teknologi |
|---|---|
| Aplikasi | **Expo SDK 58**, **React Native 0.88**, React 19, **TypeScript**, **Expo Router** (navigasi berbasis file), React Compiler |
| State | Zustand (+ persist AsyncStorage), sesi login di **SecureStore** |
| Fitur perangkat | expo-location (GPS, geofence), expo-notifications (push FCM + notifikasi lokal), expo-camera, expo-sensors (kompas, goyang HP), expo-image, react-native-maps |
| Backend | **Supabase**: PostgreSQL + Row Level Security, Auth (kode OTP email), Storage, Realtime, Edge Functions (Deno) |
| Pembayaran | **Midtrans Core API – QRIS** (sandbox), lewat Edge Function `create-qris`, `check-payment`, `midtrans-webhook` |
| Build & rilis | **EAS Build** (APK preview), GitHub Actions (menjaga Supabase tetap aktif) |

## Akun Demo

| Peran | Email | Kata sandi |
|---|---|---|
| Admin | `admin@letcycle.test` | `11223344` |
| Pengguna | `user@letcycle.test` | `iqbal2018` |
| Pengguna 2 (pemilik "Toko Contoh LetCycle") | `iqbal@gmail.com` | `iqbal2018` |

Kata sandi ini sengaja publik dan hanya untuk akun demo. Detail & cara mengecek akun: [docs/akun-demo.md](docs/akun-demo.md).
Data contoh (produk, pesanan, setoran, berita, TPS) sudah terisi: [docs/data-demo.md](docs/data-demo.md).

## Fitur Utama

- **Beranda**: ringkasan kontribusi (kg, jumlah setor, estimasi uang), tombol cepat Catat setoran, setoran terakhir,
  TPS terdekat, harga sampah, dan berita terbaru.
- **Setoran sampah**: pilih jenis sampah dan TPS, isi berat, foto bukti, estimasi uang dihitung database; draf
  tersimpan otomatis; riwayat dengan status Menunggu ditimbang / Selesai / Dibatalkan.
- **Lokasi**: daftar TPS & bank sampah urut jarak dari GPS, jam buka, jenis sampah yang diterima, tombol **Rute** ke
  Google Maps, kompas, dan pengingat saat berada di dekat titik setor.
- **Marketplace**: cari & filter kategori, detail produk, wishlist, keranjang. Produk yang stoknya habis tetap tampil
  dengan label "Stok habis".
- **Checkout & QRIS**: ongkir per toko = berat paket (kg, dibulatkan ke atas, berat volume p×l×t÷5.000) × tarif
  wilayah Rp4.000 / Rp6.000 / Rp8.000 per kg. Pembeli membayar biaya layanan 5%; bayar dengan **QRIS Midtrans**
  (mode uji). Status lunas otomatis lewat webhook + Realtime.
- **Lacak paket**: nomor pelacakan `LCX-…`, status dan riwayat perjalanan yang diperbarui langsung.
- **Toko Saya**: satu akun untuk belanja dan berjualan. Kelola produk (pilihan kemasan Kecil/Sedang/Besar/Ukuran
  sendiri), Pesanan Masuk, **Saldo & Penarikan** (hasil penjualan dikurangi biaya admin 5%).
- **Notifikasi**: riwayat notifikasi pesanan, setoran, dan berita.
- **Panel Admin**: berita, lokasi TPS, pengguna, kurir, penarikan saldo (transfer manual), pendapatan LetCycle,
  tarif & biaya, dan cek notifikasi.

Fitur yang tidak ditampilkan dalam screenshot:
- **Mode Kurir**: akun yang ditunjuk admin mengambil tugas jemput, lalu memperbarui status jemput → transit → antar.
- **Kamera**: memotret sampah untuk foto bukti setoran (bisa dibuka dengan menggoyangkan HP di Beranda).
- **Push notifikasi**: kabar pesanan, kurir, dan berita muncul di HP walaupun aplikasi ditutup (FCM, hanya di APK).

## Screenshot

Diambil dari APK di HP Android (Realme, lebar 360 dp) dengan data demo.

| Beranda | Marketplace | Lokasi | Setoran | Checkout |
|:---:|:---:|:---:|:---:|:---:|
| <img src="docs/images/app-beranda.jpg" width="180" alt="Beranda"> | <img src="docs/images/app-marketplace.jpg" width="180" alt="Marketplace"> | <img src="docs/images/app-lokasi.jpg" width="180" alt="Lokasi TPS"> | <img src="docs/images/app-setoran.jpg" width="180" alt="Setoran sampah"> | <img src="docs/images/app-checkout.jpg" width="180" alt="Checkout"> |

| QRIS (mode uji) | Lacak Paket | Toko Saya | Panel Admin | Pendapatan |
|:---:|:---:|:---:|:---:|:---:|
| <img src="docs/images/app-qris.jpg" width="180" alt="Bayar QRIS"> | <img src="docs/images/app-lacak-paket.jpg" width="180" alt="Lacak paket"> | <img src="docs/images/app-toko-saya.jpg" width="180" alt="Toko Saya"> | <img src="docs/images/app-panel-admin.jpg" width="180" alt="Panel Admin"> | <img src="docs/images/app-pendapatan.jpg" width="180" alt="Pendapatan admin"> |

## Cara Menjalankan Lokal

Prasyarat: **Node.js 20 atau lebih baru** (diuji dengan Node 24), Git, dan salah satu dari: HP Android dengan
**Expo Go** versi SDK 58, emulator Android, atau browser.

```bash
git clone https://github.com/Zundeyru/LetsCycle_Mobile.git
cd LetsCycle_Mobile
npm ci                 # pasang dependensi persis sesuai package-lock.json
npx expo start         # jalankan dev server
```

Lalu:
- **HP**: buka Expo Go, pindai kode QR yang tampil di terminal (HP dan laptop di jaringan Wi-Fi yang sama).
- **Emulator Android**: tekan `a` di terminal.
- **Browser**: tekan `w` di terminal (versi web dari aplikasi mobile).

Masuk dengan salah satu [akun demo](#akun-demo). Tidak perlu membuat file `.env`: `.env.development` dan
`.env.production` sudah ada di repo dan hanya berisi URL Supabase + publishable key (publik, dilindungi RLS).

Pemeriksaan kode:

```bash
npx tsc --noEmit       # typecheck
npx expo lint          # lint
npx expo-doctor        # cek dependensi & konfigurasi Expo
```

Catatan: push notifikasi dan peta interaktif tidak tersedia di Expo Go/web; gunakan APK (lihat Rilis APK).

## Video Marketing

- Instagram: **[TAUTAN_INSTAGRAM]** <!-- ganti dengan tautan video Instagram (publik) -->
- Video menandai/menyebut **gitkarya.rajatransform.com**.

## Rilis APK

Unduh **`app.apk`** dari halaman [GitHub Releases](https://github.com/Zundeyru/LetsCycle_Mobile/releases) (rilis
terbaru), lalu pasang di HP Android. Bila diminta, izinkan "Pasang aplikasi dari sumber tidak dikenal".

Versi web ada di rilis yang sama (`web-dist.zip`): ekstrak ke folder kosong, lalu jalankan `npx serve .` di folder itu dan
buka alamat yang ditampilkan. Checklist pengumpulan & daftar uji: [docs/pengumpulan.md](docs/pengumpulan.md).

---

# Dokumentasi teknis

## Konfigurasi lingkungan

| File | Dipakai saat |
|---|---|
| `.env.development` | `npx expo start` |
| `.env.production` | `npx expo export` dan build EAS (preview APK / production AAB) |

Isinya hanya URL Supabase + publishable key (publik, dilindungi RLS) + `EXPO_PUBLIC_APP_ENV`. **Jangan** menaruh
`service_role` atau secret apa pun di file `EXPO_PUBLIC_*`: isinya tertanam di aplikasi dan bisa dibaca siapa pun.
Contoh lengkap ada di `.env.example`.

Expo Go cukup untuk sebagian besar fitur. Push notifikasi jarak jauh di Android membutuhkan APK/development build
(`npx eas-cli@latest build --profile development --platform android`). APK preview dibuat tanpa kunci Google Maps,
sehingga Lokasi menampilkan daftar TPS + tombol Rute sebagai pengganti peta ([docs/setup-maps.md](docs/setup-maps.md)).

## Struktur folder

```
src/
  app/          Layar (Expo Router). (tabs)/ = 5 tab bawah; _layout.tsx = navigator, guard, ErrorBoundary
  components/   Komponen per fitur (deposits/, marketplace/, location/, ...); common/ = komponen bersama
  constants/    theme.ts (design token), env.ts, listPerformance.ts, images.ts
  context/      AuthContext (sesi & profil)
  hooks/        useHomeDashboard, useDeposits, usePagedQuery, useResponsive, useUserLocation, ...
  lib/          supabase/ (layanan data), notifications/, location/, logger.ts, ui/ (toast, dialog)
  services/     LocationService, ProfilePhotoService
  shared/       tipe, validator, galat (classifyError), format Rupiah/kg
  store/        Zustand (preferensi, draf, badge) + persist AsyncStorage
supabase/
  migrations/   SQL tambahan untuk mobile (dijalankan berurutan di Supabase SQL Editor; migrasi terbaru PALING AKHIR —
                menjalankan ulang migrasi lama mengembalikan seller_balance & shipping_breakdown ke versi lama)
  functions/    Edge Function (Deno): send-push, create-qris, check-payment, midtrans-webhook
  templates/    template email konfirmasi (kode OTP)
  seed_demo.sql, count_demo.sql, check_demo_accounts.sql, demo-images/   data & akun demo (docs/data-demo.md)
scripts/demo/   buat & unggah foto produk demo
docs/           dokumentasi (lihat di bawah); docs/images = screenshot
```

## Build & rilis (EAS)

| Profil | Hasil | Untuk |
|---|---|---|
| `development` | APK + dev client | uji fitur native (push, sensor) |
| `preview` | APK | dipasang langsung di HP (QA) |
| `production` | AAB | Play Store (**tidak disubmit** dalam tugas ini) |

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile preview --platform android
```

### Versi

- Application ID / Bundle ID: `com.letcycle.mobile` (tidak bisa diganti setelah rilis).
- `version` (1.0.0) dinaikkan manual: patch = perbaikan bug, minor = fitur baru, major = perubahan besar.
- Nomor build (`versionCode` / `buildNumber`) dikelola EAS di server (`appVersionSource: "remote"`) dan naik
  otomatis tiap build `production` — jangan diubah manual. Detail: [docs/release-notes.md](docs/release-notes.md).

## Keamanan (ringkas)

- Data dilindungi **Row Level Security** Supabase (diuji dengan dua akun, lalu pembeli/penjual/kurir/admin).
- Harga, ongkir, status bayar, dan saldo hanya dihitung/diubah di database atau Edge Function; aplikasi hanya
  menampilkan. Kunci Midtrans & `service_role` hanya ada di secret Edge Function.
- Nomor rekening lengkap hanya bisa dibaca admin; nama/HP/alamat pembeli baru terlihat kurir setelah tugas diambil.
- Sesi disimpan di **SecureStore** (Keychain/Keystore); AsyncStorage hanya untuk data non-rahasia.
- Hanya endpoint HTTPS; build production menolak URL non-HTTPS.
- Log production hanya galat yang sudah disamarkan (`src/lib/logger.ts`); izin Android yang tidak dipakai diblokir.
- Rincian & bukti: [docs/security-review.md](docs/security-review.md).

## Menjaga Supabase tetap aktif (GitHub Actions)

Proyek Supabase paket gratis bisa **dijeda** bila lama tidak ada aktivitas. Workflow
[.github/workflows/supabase-aktif.yml](.github/workflows/supabase-aktif.yml) berjalan **sekali sehari** (08:17 WIB)
dan bisa dijalankan manual dari tab **Actions → Supabase tetap aktif → Run workflow**.

- Hanya **membaca** beberapa baris `products`, `news`, `tps_locations`, dan `waste_categories` lewat REST Supabase,
  memakai URL dan publishable key dari `.env.production` (keduanya memang publik; data dilindungi RLS). Tidak menulis
  apa pun dan tidak memakai `service_role`.
- Workflow **gagal** (tanda merah) bila salah satu tabel tidak menjawab HTTP 200, jadi masalah koneksi ikut terlihat.
- Ini **membantu** mencegah proyek gratis dijeda, tetapi **bukan jaminan**: kebijakan Supabase bisa berubah, dan
  GitHub bisa **mematikan jadwal otomatis** bila repo lama tidak ada aktivitas (biasanya setelah 60 hari). Bila itu
  terjadi, buka tab Actions dan aktifkan lagi workflow-nya.
- `.env.production` sengaja tetap ada di repo karena dibutuhkan saat build dan oleh workflow ini; isinya hanya URL dan
  publishable key.

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [docs/setup-pembayaran-pengiriman.md](docs/setup-pembayaran-pengiriman.md) | **Urutan migrasi, secret, deploy Edge Function, webhook Midtrans, kurir, tarik saldo, sandbox → production, hasil uji** |
| [docs/pengumpulan.md](docs/pengumpulan.md) | Checklist pengumpulan, daftar uji di HP, langkah GitHub Release, membuat web-dist.zip |
| [docs/data-demo.md](docs/data-demo.md) | Data demo: unggah foto, seed_demo.sql, count_demo.sql |
| [docs/akun-demo.md](docs/akun-demo.md) | Akun demo (admin, pengguna), cek SQL hanya-baca, langkah perbaikan di Dashboard |
| [docs/setup-email.md](docs/setup-email.md) | Email konfirmasi kode OTP, Redirect URL, template, SMTP |
| [docs/setup-maps.md](docs/setup-maps.md) | Peta tanpa kunci Google Maps (tampilan pengganti di APK) |
| [docs/push-notification.md](docs/push-notification.md) | Setup push notification (FCM, Edge Function, migrasi) |
| [docs/state-lifecycle.md](docs/state-lifecycle.md) | State management & lifecycle |
| [docs/performance.md](docs/performance.md) | Pengukuran performa & memori + uji ulang |
| [docs/ui-guidelines.md](docs/ui-guidelines.md) | Design token, komponen, responsif |
| [docs/security-review.md](docs/security-review.md) | Review keamanan |
| [docs/qa-checklist.md](docs/qa-checklist.md) | QA otomatis (web) & manual (HP) |
| [docs/release-notes.md](docs/release-notes.md) | Versi, build, aturan versioning |
