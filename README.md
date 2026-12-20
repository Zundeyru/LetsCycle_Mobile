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
- **Marketplace & Toko Saya**: satu akun untuk membeli dan berjualan (tanpa tombol ganti mode).
- **Notifikasi**, **Akun**, **Panel Admin** (berita, TPS, pengguna — khusus admin).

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
  migrations/   SQL tambahan untuk mobile (dijalankan di Supabase SQL Editor)
  functions/    Edge Function send-push (Deno)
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

- Data dilindungi **Row Level Security** Supabase (diuji dengan dua akun).
- Sesi disimpan di **SecureStore** (Keychain/Keystore); AsyncStorage hanya untuk data non-rahasia.
- Hanya endpoint HTTPS; build production menolak URL non-HTTPS.
- Log production hanya galat yang sudah disamarkan (`src/lib/logger.ts`); izin Android yang tidak dipakai diblokir.
- Rincian & bukti: [docs/security-review.md](docs/security-review.md).

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [docs/week11-push.md](docs/week11-push.md) | Setup push notification (FCM, Edge Function, migrasi) |
| [docs/week12-state.md](docs/week12-state.md) | State management & lifecycle |
| [docs/performance.md](docs/performance.md) | Week 13: pengukuran performa & memori + uji ulang |
| [docs/ui-guidelines.md](docs/ui-guidelines.md) | Week 14: design token, komponen, responsif |
| [docs/security-review.md](docs/security-review.md) | Week 14: review keamanan |
| [docs/qa-checklist.md](docs/qa-checklist.md) | Week 14: QA otomatis (web) & manual (HP) |
| [docs/release-notes.md](docs/release-notes.md) | Week 14: versi, build, aturan versioning |
