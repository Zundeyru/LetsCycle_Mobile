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

| Bagian          | Teknologi                                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aplikasi        | **Expo SDK 58**, **React Native 0.88**, React 19, **TypeScript**, **Expo Router** (navigasi berbasis file), React Compiler                                    |
| State           | Zustand (+ persist AsyncStorage), sesi login di **SecureStore**                                                                                               |
| Fitur perangkat | expo-location (GPS, geofence), expo-notifications (push FCM + notifikasi lokal), expo-camera, expo-sensors (kompas, goyang HP), expo-image, react-native-maps |
| Backend         | **Supabase**: PostgreSQL + Row Level Security, Auth (kode OTP email), Storage, Realtime, Edge Functions (Deno)                                                |
| Pembayaran      | **Midtrans Core API – QRIS** (sandbox), lewat Edge Function `create-qris`, `check-payment`, `midtrans-webhook`                                                |
| Build & rilis   | **EAS Build** (APK preview), GitHub Actions (menjaga Supabase tetap aktif)                                                                                    |

## Akun Demo

| Peran                                       | Email                 | Kata sandi  |
| ------------------------------------------- | --------------------- | ----------- |
| Admin                                       | `admin@letcycle.test` | `11223344`  |
| Pengguna                                    | `user@letcycle.test`  | `iqbal2018` |
| Pengguna 2 (pemilik "Toko Contoh LetCycle") | `iqbal@gmail.com`     | `iqbal2018` |

Kata sandi ini sengaja publik dan hanya untuk akun demo. Data contoh (produk, pesanan, setoran, berita, TPS) sudah
terisi; rinciannya di [Akun dan data demo](#akun-dan-data-demo).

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

|                               Beranda                                |                                 Marketplace                                  |                                 Lokasi                                 |                                   Setoran                                   |                                Checkout                                |
| :------------------------------------------------------------------: | :--------------------------------------------------------------------------: | :--------------------------------------------------------------------: | :-------------------------------------------------------------------------: | :--------------------------------------------------------------------: |
| <img src=".github/images/app-beranda.jpg" width="180" alt="Beranda"> | <img src=".github/images/app-marketplace.jpg" width="180" alt="Marketplace"> | <img src=".github/images/app-lokasi.jpg" width="180" alt="Lokasi TPS"> | <img src=".github/images/app-setoran.jpg" width="180" alt="Setoran sampah"> | <img src=".github/images/app-checkout.jpg" width="180" alt="Checkout"> |

|                           QRIS (mode uji)                            |                                 Lacak Paket                                  |                                Toko Saya                                 |                                 Panel Admin                                  |                                    Pendapatan                                    |
| :------------------------------------------------------------------: | :--------------------------------------------------------------------------: | :----------------------------------------------------------------------: | :--------------------------------------------------------------------------: | :------------------------------------------------------------------------------: |
| <img src=".github/images/app-qris.jpg" width="180" alt="Bayar QRIS"> | <img src=".github/images/app-lacak-paket.jpg" width="180" alt="Lacak paket"> | <img src=".github/images/app-toko-saya.jpg" width="180" alt="Toko Saya"> | <img src=".github/images/app-panel-admin.jpg" width="180" alt="Panel Admin"> | <img src=".github/images/app-pendapatan.jpg" width="180" alt="Pendapatan admin"> |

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

Catatan: push notifikasi jarak jauh hanya berjalan di APK, bukan di Expo Go Android atau web (lihat [Rilis APK](#rilis-apk)).

## Video Marketing

- Instagram Reels: **<https://www.instagram.com/reel/Dhm__8UTaK_/>**
- Dibuat untuk **gitkarya.rajatransform.com**.

## Rilis APK

Rilis: **[v1.0.0 - Final Release](https://github.com/Zundeyru/LetsCycle_Mobile/releases/tag/v1.0.0)**

| File                                                                                                          | Cara memakai                                                                                  |
| ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [`app.apk`](https://github.com/Zundeyru/LetsCycle_Mobile/releases/download/v1.0.0/app.apk) (138 MB)           | Unduh di HP Android, buka, lalu izinkan "Pasang dari sumber tidak dikenal" bila diminta.      |
| [`web-dist.zip`](https://github.com/Zundeyru/LetsCycle_Mobile/releases/download/v1.0.0/web-dist.zip) (2,3 MB) | Ekstrak ke folder kosong, jalankan `npx serve .` di folder itu, lalu buka alamat yang tampil. |

---

# Dokumentasi Teknis

Klik judul abu-abu di tiap bagian untuk membuka isinya.

| Kode & rilis                                      | Server & data                                   | Kualitas                                        |
| ------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------- |
| [Struktur folder](#struktur-folder)               | [Migrasi database](#migrasi-database)           | [Panduan UI](#panduan-ui)                       |
| [Konfigurasi lingkungan](#konfigurasi-lingkungan) | [Pembayaran QRIS](#pembayaran-qris-midtrans)    | [Performa](#performa)                           |
| [Build dan versi](#build-dan-versi)               | [Ongkir dan biaya](#ongkir-dan-biaya)           | [Keamanan](#keamanan)                           |
| [State dan lifecycle](#state-dan-lifecycle)       | [Kurir dan tarik saldo](#kurir-dan-tarik-saldo) | [Hasil uji](#hasil-uji)                         |
| [Peta](#peta)                                     | [Push notifikasi](#push-notifikasi)             | [Daftar uji di HP](#daftar-uji-di-hp)           |
|                                                   | [Email konfirmasi](#email-konfirmasi)           | [Keterbatasan](#keterbatasan-yang-diketahui)    |
|                                                   | [Akun dan data demo](#akun-dan-data-demo)       | [Checklist pengumpulan](#checklist-pengumpulan) |
|                                                   | [Supabase tetap aktif](#supabase-tetap-aktif)   |                                                 |

## Kode dan Rilis

### Struktur folder

```
src/
  app/          Layar (Expo Router). (tabs)/ = 5 tab bawah; _layout.tsx = navigator, guard, ErrorBoundary
  components/   Komponen per fitur (deposits/, marketplace/, location/, ...); common/ = komponen bersama
  constants/    theme.ts (design token), env.ts, listPerformance.ts, images.ts
  context/      AuthContext (sesi & profil)
  hooks/        useHomeDashboard, useDeposits, usePagedQuery, useResponsive, useUserLocation, ...
  lib/          supabase/ (layanan data), notifications/, location/, logger.ts, ui/ (toast, dialog)
  services/     LocationService, ProfilePhotoService
  shared/       Tipe, validator, galat (classifyError), format Rupiah/kg
  store/        Zustand (preferensi, draf, badge) + persist AsyncStorage
supabase/
  migrations/   SQL tambahan untuk mobile, dijalankan berurutan
  functions/    Edge Function (Deno): send-push, create-qris, check-payment, midtrans-webhook
  templates/    Template email konfirmasi (kode OTP)
  *.sql         Data demo (seed_demo, count_demo) dan cek akun (check_demo_accounts)
  demo-images/  Gambar produk demo + sumber & lisensinya
scripts/demo/   Membuat & mengunggah gambar produk demo
public/         serve.json: aturan rute dinamis untuk versi web
.github/images/  Gambar yang dipakai README ini
```

### Konfigurasi lingkungan

| File               | Dipakai saat                    |
| ------------------ | ------------------------------- |
| `.env.development` | `npx expo start`                |
| `.env.production`  | `npx expo export` dan build EAS |

Isinya hanya URL Supabase, publishable key (publik, dilindungi RLS), dan `EXPO_PUBLIC_APP_ENV`. **Jangan** menaruh
`service_role` atau rahasia lain di variabel `EXPO_PUBLIC_*`: isinya tertanam di aplikasi dan bisa dibaca siapa pun.
Contoh lengkap ada di `.env.example`.

### Build dan versi

| Profil EAS    | Hasil            | Untuk                                             |
| ------------- | ---------------- | ------------------------------------------------- |
| `development` | APK + dev client | Uji fitur native saat mengembangkan               |
| `preview`     | APK              | Dipasang langsung di HP (dipakai untuk rilis ini) |
| `production`  | AAB              | Play Store (tidak disubmit)                       |

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile preview --platform android
```

- Application ID / Bundle ID: `com.letcycle.mobile` (tidak bisa diganti setelah rilis).
- `version` dinaikkan manual di `app.json`: patch = perbaikan bug, minor = fitur baru, major = perubahan besar.
- Nomor build (`versionCode` / `buildNumber`) dikelola EAS di server; jangan diubah manual.
- `app.json` mematikan R8 (`enableMinifyInReleaseBuilds: false`). R8 pernah merusak WorkManager sehingga APK langsung
  tertutup saat dibuka.

<details>
<summary>Membuat web-dist.zip</summary>

```powershell
npx expo export --platform web

Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
if (Test-Path web-dist.zip) { Remove-Item web-dist.zip }
$dist = (Resolve-Path dist).Path
$zip = [System.IO.Compression.ZipFile]::Open("$PWD\web-dist.zip", 'Create')
Get-ChildItem $dist -Recurse -File | ForEach-Object {
  $rel = $_.FullName.Substring($dist.Length + 1) -replace '\\', '/'
  [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel, 'Optimal')
}
$zip.Dispose()
```

`index.html` harus tepat di root zip. Jangan memakai `Compress-Archive` bawaan PowerShell 5: path di dalam zip memakai
`\` dan bisa rusak di Linux. `serve.json` (dari `public/`) membuat tautan langsung seperti `/product/7` tidak 404.

</details>

### State dan lifecycle

| Kebutuhan                                   | Tempat                                                | Alasan                                                                            |
| ------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------- |
| Sesi login + profil                         | Context API (`AuthContext`), token di **SecureStore** | Jarang berubah, dibaca hampir semua layar; token wajib terenkripsi                |
| Preferensi, draf form, filter, badge        | Zustand (`appStore`) + AsyncStorage                   | Komponen hanya render ulang untuk potongan state yang dipakai; data bukan rahasia |
| Data server (produk, pesanan, setoran, TPS) | State lokal lewat hook                                | Sumber kebenarannya database; selalu diambil ulang                                |

<details>
<summary>Rincian penyimpanan dan siklus hidup aplikasi</summary>

- Yang disimpan di HP: preferensi, draf Setoran & Tambah Produk (per akun), dan filter Marketplace. Angka badge tidak
  disimpan. Data tersimpan yang rusak divalidasi dan diganti nilai bawaan.
- Saat dibuka, aplikasi menunggu preferensi dan sesi selesai dipulihkan sebelum menampilkan layar.

| Hook                     | Tugas                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| `useAppState`            | Memantau aplikasi aktif / di latar belakang                                                   |
| `useDraftAutosave`       | Menyimpan draf 600 ms setelah berhenti mengetik, dan langsung saat aplikasi ke latar belakang |
| `useRefreshOnForeground` | Memuat ulang data bila aplikasi kembali setelah ≥ 60 detik                                    |
| `useUserLocation`        | GPS hanya hidup saat layar terbuka dan aplikasi aktif                                         |

</details>

### Peta

Proyek ini tidak memakai kunci Google Maps, jadi tidak ada yang perlu disiapkan. Di Expo Go dan iOS peta interaktif
tampil normal. Di **APK Android** dan web, kotak peta diganti keterangan; daftar TPS, jarak, dan tombol **Rute** ke
Google Maps tetap berfungsi. Titik alamat diambil dari **Pakai lokasi saya** atau pusat kota. Ongkir tidak bergantung
pada peta.

Bila suatu saat punya kunci, isi variabel `GOOGLE_MAPS_ANDROID_API_KEY` saat build lalu build ulang.

## Server dan Data

Backend dipakai bersama LetCycle Web. Contoh perintah di bawah memakai proyek Supabase `plnajhhocslogobtsext`. Kunci
Midtrans dan `service_role` **hanya** disimpan sebagai secret Edge Function, tidak pernah di `.env`, kode, atau Git.

### Migrasi database

Jalankan isi file di `supabase/migrations/` lewat Supabase **SQL Editor**, satu per satu sesuai urutan. Semuanya aman
dijalankan ulang dan sudah aktif di database live.

> **Perhatikan urutan.** Beberapa migrasi mengganti fungsi yang sama. Bila menjalankan ulang migrasi #4, #6, #8, atau
> `setup.sql` milik web, jalankan ulang **#10, #11, dan #12** sesudahnya. Kalau tidak, ongkir dan saldo kembali ke
> rumus lama.

<details>
<summary>Daftar 13 migrasi</summary>

| #   | File                                        | Isi                                                |
| --- | ------------------------------------------- | -------------------------------------------------- |
| 1   | `20261220000000_mobile_additions.sql`       | Setoran, token push, data notifikasi               |
| 2   | `20261221000000_push_notifications.sql`     | Preferensi dan pengirim push                       |
| 3   | `20261222000000_home_stats.sql`             | Statistik Beranda                                  |
| 4   | `20261223000000_shipping_zones.sql`         | 119 kota se-Jawa, pin alamat/toko, ongkir per zona |
| 5   | `20261224000000_cheaper_shipping_rates.sql` | Penyesuaian tarif                                  |
| 6   | `20261225000000_payments_qris.sql`          | Pembayaran QRIS                                    |
| 7   | `20261226000000_shipments_couriers.sql`     | Kurir, pengiriman, riwayat, Realtime               |
| 8   | `20261227000000_withdrawals_manual.sql`     | Tarik saldo manual, rekening khusus admin          |
| 9   | `20261228000000_push_diagnostics.sql`       | Jejak kiriman push, Cek notifikasi                 |
| 10  | `20261229000000_simple_shipping_per_kg.sql` | Ongkir berat × tarif wilayah                       |
| 11  | `20261230000000_admin_fee.sql`              | Biaya admin penjual, pendapatan                    |
| 12  | `20261231000000_buyer_service_fee.sql`      | Biaya layanan pembeli                              |
| 13  | `20270101000000_show_sold_out_products.sql` | Produk habis tetap tampil                          |

Cek cepat:

```sql
select payment_environment, rate_same_city, rate_same_province, rate_other_province,
       volumetric_divisor, admin_fee_percent, buyer_fee_percent
from public.app_settings;                 -- sandbox, 4000, 6000, 8000, 5000, 5.00, 5.00
select count(*) from public.cities;       -- 119
```

</details>

### Pembayaran QRIS (Midtrans)

Alur: aplikasi → `create-qris` → Midtrans → pembeli membayar → `midtrans-webhook` → status pesanan berubah lewat
Realtime. Nominal selalu diambil dari database.

<details>
<summary>Setup, uji di sandbox, dan pindah ke production</summary>

**Setup**

1. Di dashboard Midtrans (**Sandbox**) → **Settings → Access Keys**, ambil Server Key dengan izin **Core API: Write**.
2. Di **Settings → Payment → Notification URL**, isi
   `https://plnajhhocslogobtsext.supabase.co/functions/v1/midtrans-webhook`.
3. Simpan secret dan deploy fungsi:

```bash
npx supabase login
npx supabase secrets set MIDTRANS_SERVER_KEY_SANDBOX=<server key> --project-ref plnajhhocslogobtsext
npx supabase secrets set MIDTRANS_SIGNATURE_KEY_SANDBOX=<signature key> --project-ref plnajhhocslogobtsext
npx supabase functions deploy create-qris --project-ref plnajhhocslogobtsext
npx supabase functions deploy check-payment --project-ref plnajhhocslogobtsext
npx supabase functions deploy midtrans-webhook --no-verify-jwt --project-ref plnajhhocslogobtsext
```

`--no-verify-jwt` hanya untuk webhook karena pemanggilnya server Midtrans. Keasliannya diperiksa lewat tanda tangan
SHA-512, lalu status dicek ulang ke Midtrans.

**Uji tanpa uang sungguhan**

1. Buat pesanan sampai layar **Bayar dengan QRIS** (pita "MODE UJI").
2. Tekan **Salin tautan QR**, tempel di <https://simulator.sandbox.midtrans.com/v2/qris/index>, lalu bayar.
3. Layar berubah menjadi **Pembayaran berhasil** dan penjual diberi tahu.

**Pindah ke production** (setelah akun Midtrans Production disetujui): simpan `MIDTRANS_SERVER_KEY_PRODUCTION` dan
`MIDTRANS_SIGNATURE_KEY_PRODUCTION`, isi URL webhook yang sama di Midtrans Production, lalu jalankan:

```sql
update public.app_settings set payment_environment = 'production';
```

Saldo penjual kemudian hanya menghitung pembayaran production. Untuk kembali, isi lagi dengan `'sandbox'`.

</details>

### Ongkir dan biaya

```
berat paket    = yang terbesar dari timbangan dan (p × l × t cm ÷ 5.000), dibulatkan ke atas, minimal 1 kg
ongkir         = berat paket × tarif   (sesama kota Rp4.000 · sesama provinsi Rp6.000 · beda provinsi Rp8.000 per kg)
pembeli bayar  = subtotal + ongkir + biaya layanan 5%      25.000 + 6.000 + 1.250 = 32.250
penjual terima = subtotal − biaya admin 5%                 25.000 − 1.250         = 23.750
LetCycle       = biaya admin + biaya layanan               1.250 + 1.250          =  2.500
```

- Kedua biaya dihitung dari harga produk; ongkir tidak kena biaya apa pun.
- Semua angka dihitung **database** dan dikunci saat pesanan dibuat. Mengubah tarif tidak mengubah pesanan lama.
- Admin mengatur tarif di **Panel Admin → Tarif & biaya** dan melihat hasilnya di **Pendapatan** (hanya pesanan selesai).

### Kurir dan tarik saldo

**Kurir** adalah akun LetCycle yang ditunjuk admin lewat **Panel Admin → Kurir → Jadikan kurir**.

| Pelaku  | Langkah                                                                                                                  |
| ------- | ------------------------------------------------------------------------------------------------------------------------ |
| Penjual | **Proses Pesanan** → **Siap Dijemput Kurir** (nomor `LCX-…` dibuat)                                                      |
| Kurir   | **Akun → Mode Kurir** → **Ambil Tugas** → **Paket Sudah Dijemput** → kota transit → **Mulai Antar** → **Paket Terkirim** |
| Pembeli | Memantau **Lacak Paket**, lalu **Pesanan Diterima**                                                                      |

**Tarik saldo.** Saldo berasal dari pesanan yang sudah diterima pembeli, setelah dipotong biaya admin. Penjual
mengajukan di **Toko Saya → Saldo & Penarikan** dan saldonya langsung dicadangkan. Admin mentransfer manual, lalu
menekan **Sudah Ditransfer** (dengan nomor referensi) atau **Tolak** (saldo kembali). Di mode sandbox jangan
mentransfer uang sungguhan.

### Push notifikasi

```
Aksi → baris di tabel notifications → trigger database → Edge Function send-push → Expo Push → FCM → HP
```

Riwayat selalu tersimpan di aplikasi walau push gagal. Ketuk notifikasi membuka layar terkait. Status pengiriman
terlihat di **Panel Admin → Cek notifikasi**.

<details>
<summary>Setup push dan Firebase</summary>

1. Simpan alamat dan kata kunci pemanggil di Vault (SQL Editor), dengan string acak buatanmu:

```sql
select vault.create_secret('https://plnajhhocslogobtsext.supabase.co/functions/v1/send-push', 'send_push_url');
select vault.create_secret('<string-acak>', 'send_push_secret');
```

2. Pakai string yang sama sebagai secret, lalu deploy:

```bash
npx supabase secrets set SEND_PUSH_SECRET=<string-acak> --project-ref plnajhhocslogobtsext
npx supabase functions deploy send-push --no-verify-jwt --project-ref plnajhhocslogobtsext
```

3. **Firebase:** `google-services.json` ada di root proyek (konfigurasi klien, boleh publik). Kunci **FCM V1** diunggah
   ke EAS lewat `npx eas-cli@latest credentials` → Android → Google Service Account, dan tidak disimpan di proyek.
4. Build ulang APK. Push jarak jauh tidak berjalan di Expo Go Android.

Kategori push (pesanan, setoran, berita) bisa dimatikan per HP di **Akun → Pengaturan**. Token yang sudah tidak berlaku
dihapus otomatis.

</details>

### Email konfirmasi

Pendaftaran memakai **kode 6 digit** dari email yang diketik di aplikasi. Tautan di email menjadi cadangan dan membuka
aplikasi lewat `letcycle://welcome`.

<details>
<summary>Setup di Supabase Dashboard</summary>

1. **Authentication → URL Configuration → Redirect URLs**: tambahkan `letcycle://**` (APK) dan `exp://**` (Expo Go).
   _Site URL_ tetap alamat web LetCycle.
2. **Email Templates → Confirm sign up**: subjek `Kode konfirmasi akun LetCycle`, isi dari
   `supabase/templates/confirm-signup.html`. Jangan hapus `{{ .ConfirmationURL }}` karena dipakai web.
3. **SMTP Settings**: pasang SMTP sendiri (Resend, Brevo, dan sejenisnya). Layanan bawaan hanya 2 email per jam, dan
   proyek gratis baru tidak bisa mengubah template tanpa SMTP sendiri.
4. **Providers → Email**: pastikan _Confirm email_ aktif. Bila panjang kode bukan 6 digit, isi
   `EXPO_PUBLIC_EMAIL_OTP_LENGTH`.

</details>

### Akun dan data demo

Akun demo ada di bagian [Akun Demo](#akun-demo). Data contoh sudah terisi di database live.

<details>
<summary>Mengecek dan memperbaiki akun demo</summary>

Jalankan `supabase/check_demo_accounts.sql` di SQL Editor (hanya membaca). Setiap baris harus `ok = true`.

| Masalah                   | Langkah di Supabase Dashboard                                        |
| ------------------------- | -------------------------------------------------------------------- |
| Akun belum ada            | **Authentication → Users → Add user**, centang **Auto Confirm User** |
| Email belum terkonfirmasi | Pilih akun → **⋯** → **Confirm email**                               |
| Diblokir                  | Pilih akun → **Unban user**                                          |
| Ditangguhkan              | **Panel Admin → Pengguna** → aktifkan                                |
| Role admin salah          | Jalankan SQL di bawah, lalu keluar dan masuk lagi di aplikasi        |

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
where lower(email) = 'admin@letcycle.test';
```

</details>

<details>
<summary>Mengisi ulang data demo</summary>

1. Unggah gambar produk. Email dan kata sandi hanya lewat variabel lingkungan:

```powershell
$env:SEED_SELLER_EMAIL="email-penjual-contoh"
$env:SEED_SELLER_PASSWORD="..."
$env:SEED_USER_PASSWORD="..."
node scripts/demo/upload-images.mjs
```

2. Buka `supabase/seed_demo.sql` di SQL Editor, ganti `'EMAIL_PENJUAL'` di baris atas, lalu **Run**. Jangan commit
   nilainya.
3. Jalankan `supabase/count_demo.sql`. Semua baris harus `ok = true`.

| Modul                | Isi                                                                               |
| -------------------- | --------------------------------------------------------------------------------- |
| Produk               | 8 di toko contoh, 5 di toko `user@letcycle.test`, lengkap dengan gambar           |
| Data umum            | 5 jenis sampah, 5 TPS/bank sampah, minimal 5 berita                               |
| `user@letcycle.test` | 2 alamat, 5 setoran, 5 pesanan berbeda status, 5 wishlist, 5 notifikasi, 2 ulasan |
| Pesanan masuk        | 5 pesanan di toko `user@letcycle.test`                                            |
| Lacak paket          | 4 pengiriman dengan riwayat                                                       |

Seed aman dijalankan ulang, tidak mengirim push, dan memakai identitas contoh. Pesanan demo yang sudah dibayar berlabel
"Simulasi" dan tidak menjadi saldo. Sumber dan lisensi gambar:
[SUMBER-DAN-LISENSI.md](supabase/demo-images/SUMBER-DAN-LISENSI.md).

</details>

### Supabase tetap aktif

Workflow [supabase-aktif.yml](.github/workflows/supabase-aktif.yml) membaca beberapa baris data publik **sekali sehari**
(08:17 WIB) dan bisa dijalankan manual dari tab **Actions**. Workflow gagal bila ada tabel yang tidak menjawab 200.

Ini **membantu** mencegah proyek gratis dijeda, tetapi **bukan jaminan**. GitHub juga bisa mematikan jadwalnya bila repo
lama tidak aktif; aktifkan lagi dari tab Actions.

## Kualitas

### Panduan UI

Semua warna, ukuran huruf, jarak, dan radius berasal dari `src/constants/theme.ts`, dengan komponen bersama di
`src/components/common/`.

<details>
<summary>Token, komponen, dan tampilan di beberapa ukuran layar</summary>

| Token            | Nilai                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Warna utama      | `primary` `#3A7D44`, `teal` `#174A4A`, `accent` `#A7C957`                                 |
| Latar dan teks   | `background` `#F5F7F2`, `surface` `#FFFFFF`, `text` `#263238`                             |
| Status           | hijau = selesai, biru = diproses, kuning = menunggu, merah = dibatalkan/retur, abu = draf |
| Huruf            | Poppins 12–24, judul besar Playfair Display 29                                            |
| Jarak dan radius | 4–40 dan 8–22                                                                             |

- Setiap layar punya keadaan memuat, kosong, gagal (dengan "Coba lagi"), dan berhasil.
- Area sentuh minimal 44×44 dan tombol ikon punya label pembaca layar.
- Grid 2 kolom di HP dan 3 kolom di tablet.
- Format: `Rp 12.000`, `18 Des 2026`, `2,5 kg`. Bahasa Indonesia dengan sapaan "kamu".

|                                  HP kecil (360 dp)                                  |                                        HP besar                                         |                                        Tablet                                        |
| :---------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------: |
| <img src=".github/images/ui-beranda-360.png" width="180" alt="Beranda di HP kecil"> | <img src=".github/images/ui-beranda-sesudah.png" width="180" alt="Beranda di HP besar"> | <img src=".github/images/ui-beranda-tablet.png" width="260" alt="Beranda di tablet"> |

</details>

### Performa

Diukur di build produksi web dengan CPU diperlambat 4× (20 Des 2026). Pengukuran FPS dan RAM di HP belum dilakukan.

| Metrik                      | Hasil                                       |
| --------------------------- | ------------------------------------------- |
| Beranda siap (cache hangat) | 1,3 detik, sebagian besar menunggu jaringan |
| Scroll Beranda 4 detik      | 0 frame tersendat                           |
| Buka–tutup layar 10×        | Memori tetap 12,8 MB, tidak ada kebocoran   |
| Foto unggahan 5,02 MB       | Menjadi 88,6 KB                             |

<details>
<summary>Optimasi yang diterapkan</summary>

- Semua daftar memakai `FlatList` dengan 20 data per halaman; pencarian menunggu 300 ms setelah berhenti mengetik.
- React Compiler aktif: saat GPS berubah, hanya kartu TPS yang render ulang.
- Foto dikecilkan ke maksimal 1080 px (JPEG 0,7) sebelum diunggah; gambar di-cache dengan `expo-image`.
- Listener lokasi, sensor, notifikasi, dan request dihentikan saat layar ditinggalkan.
- Satu animasi skeleton dipakai bersama, dan request ganda saat membuka daftar sudah dihapus.

![Hasil pengukuran sebelum dan sesudah](.github/images/perf-hasil-pengukuran.png)

</details>

### Keamanan

- **Row Level Security** di semua tabel; diuji dengan akun berbeda, pengguna tidak bisa membaca atau mengubah data
  orang lain.
- Harga, ongkir, status bayar, dan saldo hanya diubah di database atau Edge Function. Pembeli tidak bisa menandai
  pesanannya sendiri lunas.
- Webhook dan `send-push` menolak pemanggil tanpa tanda tangan atau kata kunci yang benar (401).
- Sesi login di SecureStore. Hanya endpoint HTTPS yang diterima build production.
- Nomor rekening lengkap hanya terlihat admin. Alamat penerima baru terlihat kurir setelah tugas diambil.
- Log production hanya galat, dengan token, email, dan nomor HP disamarkan.
- Izin mikrofon, lokasi latar belakang, dan tulis penyimpanan diblokir di Android.
- `.env.production` dan `google-services.json` memang boleh publik: keduanya berisi pengenal klien, bukan rahasia.

### Hasil uji

Ditulis apa adanya; "belum" berarti belum ada bukti.

| Bagian                                                         | Hasil                                                            |
| -------------------------------------------------------------- | ---------------------------------------------------------------- |
| Clone bersih: `npm ci`, `tsc`, `lint`, `expo-doctor`           | Lolos (20/20)                                                    |
| Versi web, 49 layar sebagai tamu, pengguna, dan admin          | Lolos: tidak ada layar putih, gambar pecah, atau error Console   |
| HP Realme RMX3867 (Android 16), menu tamu, pengguna, dan admin | Lolos, tidak ada crash; banner offline muncul dan aplikasi pulih |
| QRIS sandbox: QR tampil di HP dan status lunas otomatis        | Lolos                                                            |
| Data demo di database live                                     | Lolos, semua modul terisi                                        |
| Database: ongkir, biaya, QRIS, kurir, penarikan, seed          | Lolos di database uji (PGlite)                                   |
| Notifikasi uji ke HP                                           | Diterima layanan Expo; tanda terima HP belum dicek               |
| Push berita/pesanan saat aplikasi ditutup                      | Lolos                                                            |
| Kurir dan Lacak Paket langsung dengan dua HP                   | Lolos                                                            |
| Email OTP dengan alamat email asli                             | Lolos                                                            |
| `app.apk` rilis di HP lain                                     | Lolos                                                            |

### Daftar uji di HP

<details>
<summary>16 langkah untuk <code>app.apk</code> di HP yang belum pernah memasang LetCycle</summary>

Aplikasi tidak boleh menutup sendiri di langkah mana pun.

| #   | Langkah                                                           | Hasil yang diharapkan                   |
| --- | ----------------------------------------------------------------- | --------------------------------------- |
| 1   | Pasang dan buka `app.apk`                                         | Layar awal: Masuk, Daftar, atau tamu    |
| 2   | Sebagai tamu: Beranda, Marketplace, detail produk, Lokasi, Berita | Produk bergambar dan TPS tampil         |
| 3   | Login `user@letcycle.test`                                        | Berhasil masuk                          |
| 4   | Buka kelima tab                                                   | Terisi data demo                        |
| 5   | Lokasi → izinkan lokasi → Rute                                    | Jarak muncul, Google Maps terbuka       |
| 6   | Setoran → Foto bukti → kamera                                     | Foto bisa dipakai                       |
| 7   | Catat setoran                                                     | Muncul di riwayat "Menunggu ditimbang"  |
| 8   | Keranjang → Checkout → alamat demo                                | Ongkir, biaya layanan, dan total tampil |
| 9   | Buat Pesanan → Bayar dengan QRIS                                  | QR dengan pita MODE UJI                 |
| 10  | Pesanan dikirim → Lacak paket                                     | Nomor `LCX-…` dan riwayat               |
| 11  | Toko Saya → Pesanan Masuk, Saldo                                  | Nama pembeli terbaca utuh, saldo tampil |
| 12  | Notifikasi → Izinkan notifikasi                                   | Banner ajakan hilang                    |
| 13  | Keluar, login `admin@letcycle.test` → Panel Admin                 | Semua menu terbuka                      |
| 14  | Admin menerbitkan berita, aplikasi di HP pengguna ditutup         | Push masuk; diketuk membuka berita      |
| 15  | Tombol kembali Android                                            | Kembali ke layar sebelumnya             |
| 16  | Matikan data dan Wi-Fi, lalu nyalakan lagi                        | Banner offline muncul lalu hilang       |

</details>

### Keterbatasan yang diketahui

- APK Android tidak menampilkan peta interaktif (lihat [Peta](#peta)).
- Pembayaran masih mode uji (sandbox); tidak ada uang sungguhan.
- "Simpan QR" kemungkinan gagal di Android 9 ke bawah. Alternatifnya, salin tautan QR.
- Halaman checkout LetCycle Web masih menampilkan ongkir Rp9.000 dan belum menampilkan biaya layanan. Total pesanannya
  tetap dihitung benar oleh database.

### Checklist pengumpulan

- [x] Clone bersih berjalan tanpa error
- [x] Semua modul terisi data demo
- [x] Kedua akun demo bisa login
- [x] Tidak ada gambar pecah
- [x] Tidak ada localhost atau IP lokal di kode yang berjalan
- [x] Tidak ada rahasia, `node_modules`, atau APK di Git
- [x] `app.apk` ada di Releases
- [ ] `app.apk` sudah dites di HP lain
- [x] `web-dist.zip` ada di Releases dan tampil normal
- [x] Video Instagram publik, tautannya ada di README
- [x] README lengkap dengan screenshot
