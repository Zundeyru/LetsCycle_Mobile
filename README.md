# LetCycle Mobile

Aplikasi mobile LetCycle (Expo SDK 58, React Native, TypeScript, Expo Router) untuk mencatat setoran sampah,
menemukan TPS/bank sampah terdekat, dan berjual-beli produk daur ulang. Backend-nya **Supabase yang sama dengan
LetCycle Web**, jadi akun, produk, pesanan, setoran, berita, dan TPS tersinkron di kedua platform.

## Menjalankan aplikasi

```bash
npm install
npx expo start          # dev server; tekan a (Android), i (iOS), w (web)
npx tsc --noEmit        # typecheck
npx expo lint           # lint
```

Konfigurasi dibaca otomatis sesuai mode (lihat `.env.example`):

| File | Dipakai saat |
|---|---|
| `.env.development` | `npx expo start` |
| `.env.production` | `npx expo export` dan build EAS (preview APK / production AAB) |

Isinya hanya URL Supabase + publishable key (publik, dilindungi RLS) + `EXPO_PUBLIC_APP_ENV`. **Jangan** menaruh
`service_role` atau secret apa pun di file `EXPO_PUBLIC_*` — isinya tertanam di aplikasi dan bisa dibaca siapa pun.

Expo Go cukup untuk sebagian besar fitur. Push notification jarak jauh di Android membutuhkan development build
(`npx eas-cli@latest build --profile development --platform android`).

## Fitur

- **Beranda**: dasbor kontribusi (setoran selesai), menu cepat, setoran terakhir, TPS terdekat (jarak + jam buka),
  harga sampah, berita. Tiap bagian dimuat paralel dan punya keadaan memuat/kosong/gagal sendiri.
- **Setoran**: catat setoran (kategori, berat, TPS, foto bukti), draf tersimpan, riwayat berhalaman.
- **Lokasi**: peta TPS, GPS, urutan jarak, geofence + notifikasi lokal, kompas.
- **Akun & email**: daftar dengan kode konfirmasi di email (diketik di aplikasi), layar selamat datang sekali.
- **Marketplace & Toko Saya**: satu akun untuk membeli dan berjualan (tanpa tombol ganti mode).
  - Kota se-Jawa (119) + pin lokasi alamat dan toko. Ongkir = berat paket (kg, dibulatkan ke atas; berat volume
    p×l×t÷5.000) × tarif wilayah Rp4.000 / Rp6.000 / Rp8.000 per kg, dihitung database. Form produk memakai pilihan
    kemasan Kecil/Sedang/Besar/Ukuran sendiri.
  - Biaya admin di kedua pihak, dihitung database dari harga produk: penjual dipotong 5%, pembeli membayar biaya
    layanan 5% (masuk ke total QRIS). Ongkir tidak kena biaya.
  - Bayar dengan **QRIS Midtrans** (sandbox: pita "MODE UJI"). Status lunas otomatis lewat webhook + Realtime.
  - **Kurir LetCycle** (akun yang ditunjuk admin): nomor pelacakan `LCX-…`, layar Lacak paket yang diperbarui
    langsung, Mode Kurir (ambil tugas → jemput → transit → antar).
  - **Tarik saldo**: saldo dari subtotal pesanan yang diterima. Admin mentransfer manual lalu mencatat nomor referensi.
- **Notifikasi** (ajakan izin push bila belum aktif), **Akun**, **Panel Admin** (berita, TPS, pengguna, kurir, penarikan,
  pendapatan, tarif & biaya, cek notifikasi — khusus admin).

## Struktur folder

```
src/
  app/          Layar (Expo Router). (tabs)/ = 5 tab bawah; _layout.tsx = navigator, guard, ErrorBoundary
  components/   Komponen per fitur; common/ = komponen bersama (Button, StatusChip, EmptyState, ...)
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
docs/           dokumentasi per minggu (lihat di bawah)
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
| [docs/setup-email.md](docs/setup-email.md) | Email konfirmasi kode OTP, Redirect URL, template, SMTP |
| [docs/setup-maps.md](docs/setup-maps.md) | Peta tanpa kunci Google Maps (tampilan pengganti di APK) |
| [docs/week11-push.md](docs/week11-push.md) | Setup push notification (FCM, Edge Function, migrasi) |
| [docs/week12-state.md](docs/week12-state.md) | State management & lifecycle |
| [docs/performance.md](docs/performance.md) | Week 13: pengukuran performa & memori + uji ulang |
| [docs/ui-guidelines.md](docs/ui-guidelines.md) | Week 14: design token, komponen, responsif |
| [docs/security-review.md](docs/security-review.md) | Week 14: review keamanan |
| [docs/qa-checklist.md](docs/qa-checklist.md) | Week 14: QA otomatis (web) & manual (HP) |
| [docs/release-notes.md](docs/release-notes.md) | Week 14: versi, build, aturan versioning |
