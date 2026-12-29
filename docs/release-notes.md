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

Tambahan setelah Week 13 (Fase 1–6, 22–23 Des 2026; panduan server: `docs/setup-pembayaran-pengiriman.md`):

- **Layar awal**: belum login → pilih **Masuk**, **Daftar akun baru**, atau **Lihat-lihat dulu sebagai tamu** (pilihan
  tamu diingat sampai keluar dari akun).
- **Daftar dengan kode email** (OTP diketik di aplikasi, tautan email sebagai cadangan ke `letcycle://`) dan layar
  **Selamat datang** sekali setelah akun aktif.
- **Ongkir per kg × zona**: 119 kabupaten/kota se-Jawa, pin lokasi alamat & toko, berat tagih = max(timbangan, volume),
  dihitung database. Peta tanpa kunci Google Maps (tampilan pengganti di APK).
- **Bayar dengan QRIS Midtrans** (sandbox): QR + hitung mundur, simpan QR, status lunas otomatis (webhook + Realtime),
  pita "MODE UJI". Uang simulasi lama menjadi Rp0 dan berlabel "Simulasi".
- **Kurir LetCycle**: nomor pelacakan `LCX-…`, layar **Lacak paket** yang diperbarui langsung, **Mode Kurir**, dan
  **Panel Admin → Kurir**.
- **Tarik saldo** dengan transfer manual admin (**Panel Admin → Penarikan**, nomor referensi / alasan tolak).
- **Push notification Android** lewat Firebase Cloud Messaging (`google-services.json` + kunci FCM V1 di EAS).

### Masalah yang diketahui

- **Build `preview` pertama (build 1, 23 Des 2026) langsung tertutup saat dibuka.** Log HP (`adb logcat`):
  `Failed to create an instance of class androidx.work.impl.WorkDatabase` di `WorkManagerInitializer`. Penyebab: template
  Expo SDK 58 menyalakan R8 (`android.enableMinifyInReleaseBuilds=true`) dan R8 merusak kelas database WorkManager
  (dipakai push/FCM). Perbaikan: plugin `expo-build-properties` dengan `enableMinifyInReleaseBuilds: false` dan
  `enableShrinkResourcesInReleaseBuilds: false` di `app.json` (APK sedikit lebih besar, tanpa pengacakan kode).
  Patch paket Expo juga disamakan (`expo-doctor` 20/20). Perlu build ulang.
- **Build `preview` kedua (23 Des 2026): tab Lokasi dan "Pakai lokasi saya" di form alamat error** (layar galat, tampak
  seperti masalah koneksi). Log HP: `Element type is invalid … got: undefined` di `TpsMap`. Penyebab: `TpsMap.native.tsx` dan
  `PinMap.native.tsx` mengimpor tampilan pengganti dari `@/components/location/TpsMap`/`PinMap`, yang di Android terbaca
  sebagai file `.native` itu sendiri. Tidak terlihat di Expo Go (peta asli dipakai) maupun web. Perbaikan: tampilan
  pengganti dipindah ke `TpsMapFallback.tsx` dan `PinMapFallback.tsx` (tanpa varian `.native`). Perlu build ulang.

- Logo masih ikon sederhana buatan Week 14 (`TODO: ganti logo final`).
- Push: sisi server lengkap (migrasi, Vault, `SEND_PUSH_SECRET`, `send-push` terdeploy; panggilan tanpa secret
  ditolak 401). Pengecekan 29 Des 2026: **0 HP terdaftar**, sehingga tidak ada push yang terkirim, dan berita terbit tidak
  membuat riwayat. Diperbaiki dengan migrasi `20261228000000_push_diagnostics.sql` + ajakan izin di layar Notifikasi +
  Panel Admin → Cek notifikasi. Penerimaan push di HP **belum diuji** (perlu migrasi, deploy ulang `send-push`, dan
  build `preview` baru).
- QRIS, kurir, dan penarikan sudah lolos uji otomatis (database + layar web), tetapi **belum diuji di HP**
  (simulator Midtrans, dua HP untuk Realtime). Lihat `docs/qa-checklist.md` bagian B.
- "Simpan QR" memakai izin tulis galeri; karena `WRITE_EXTERNAL_STORAGE` diblokir, penyimpanan kemungkinan gagal di
  **Android 9 ke bawah** (pembeli tetap bisa memindai dari layar atau menyalin tautan QR). Belum diuji di HP.
- Pengukuran performa di HP fisik (FPS peta, CPU/RAM) belum dilakukan — lihat `docs/performance.md` bagian 8.

## Aturan menaikkan versi

- **`version`** (dilihat pengguna, mis. 1.0.0 → 1.0.1 → 1.1.0): dinaikkan manual di `app.json` —
  patch untuk perbaikan bug, minor untuk fitur baru, major untuk perubahan besar.
- **Nomor build** (`versionCode` Android / `buildNumber` iOS): **jangan diubah manual**. EAS menyimpannya di server
  (`appVersionSource: "remote"`) dan profil `production` menaikkannya otomatis (`autoIncrement`) setiap build.
  Play Store menolak AAB dengan versionCode yang sama atau lebih kecil dari yang sudah pernah diunggah.
- Cek/atur nomor build: `npx eas-cli@latest build:version:get` / `build:version:set`.
