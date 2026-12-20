# Release Notes — LetCycle Mobile

## 1.0.0 (release candidate) — Desember 2026

| Hal | Nilai |
|---|---|
| Nama aplikasi | LetCycle |
| Application ID (Android) / Bundle ID (iOS) | `com.letcycle.mobile` (dikonfirmasi pemilik proyek; tidak bisa diganti setelah rilis) |
| Versi (`version`) | 1.0.0 |
| Nomor build | Dikelola EAS (`cli.appVersionSource: "remote"`), dimulai dari `android.versionCode` 1 / `ios.buildNumber` "1" |
| Proyek EAS | owner `letscyclemobile`, projectId `f588c8f2-dd3a-4f14-a98e-61191cf5be37` |
| Backend | Supabase (sama dengan LetCycle Web), HTTPS |

### Build

| Profil | Jenis | APP_ENV | Tujuan | Versi / build | Tanggal | Link build |
|---|---|---|---|---|---|---|
| `development` | APK + dev client | development | uji fitur native (push, sensor) | – | belum dibuat | – |
| `preview` | **APK** | production | dipasang langsung di HP untuk QA | 1.0.0 / – | belum dibuat | – |
| `production` | **AAB** | production | bukti build Play Store — **tidak disubmit** | 1.0.0 / – | belum dibuat | – |

Isi kolom "Versi / build", "Tanggal", dan "Link build" dari output `eas build` setelah build selesai.

```bash
npx eas-cli@latest login                                   # dilakukan sendiri oleh pemilik akun
npx eas-cli@latest build --profile preview --platform android
npx eas-cli@latest build --profile production --platform android   # hanya untuk bukti; jangan `eas submit`
```

### Isi rilis

- Beranda baru: dasbor kontribusi, menu cepat, setoran terakhir, TPS terdekat (jarak + jam buka), harga sampah, berita.
- Setoran sampah dengan foto bukti, draf tersimpan, riwayat berhalaman.
- Marketplace (beli), Toko Saya (jual), pesanan, wishlist, keranjang, alamat — data sama dengan web.
- Lokasi: peta TPS, GPS, geofence, kompas; kamera & goyang untuk foto sampah.
- Notifikasi: daftar & badge; push (butuh development/preview build + migrasi Week 11).
- Foto profil terlihat oleh pengguna lain (penjual di produk, penulis ulasan, lawan transaksi).
- Week 14: UI konsisten (token web), responsif HP kecil–tablet, penanganan error (timeout, offline, 5xx, respons rusak,
  ErrorBoundary), konfigurasi dev/prod, log aman, ikon & splash LetCycle, review keamanan.

### Masalah yang diketahui

- Logo masih ikon sederhana buatan Week 14 (`TODO: ganti logo final`).
- Push notification belum diuji di HP sampai migrasi `20261221000000_push_notifications.sql`, secret Vault, dan
  Edge Function `send-push` dipasang (lihat `docs/week11-push.md`).
- Pengukuran performa di HP fisik (FPS peta, CPU/RAM) belum dilakukan — lihat `docs/performance.md` bagian 8.

## Aturan menaikkan versi

- **`version`** (dilihat pengguna, mis. 1.0.0 → 1.0.1 → 1.1.0): dinaikkan manual di `app.json` —
  patch untuk perbaikan bug, minor untuk fitur baru, major untuk perubahan besar.
- **Nomor build** (`versionCode` Android / `buildNumber` iOS): **jangan diubah manual**. EAS menyimpannya di server
  (`appVersionSource: "remote"`) dan profil `production` menaikkannya otomatis (`autoIncrement`) setiap build.
  Play Store menolak AAB dengan versionCode yang sama atau lebih kecil dari yang sudah pernah diunggah.
- Cek/atur nomor build: `npx eas-cli@latest build:version:get` / `build:version:set`.
