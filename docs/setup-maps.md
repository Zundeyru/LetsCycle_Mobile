# Peta di LetCycle Mobile

LetCycle **tidak memakai kunci Google Maps** dan tidak membutuhkan akun penagihan (kartu) Google Cloud.
Tidak ada yang perlu disiapkan.

| Di mana | Peta |
|---|---|
| Expo Go (Android & iOS) | Peta interaktif tampil normal (Expo Go tidak butuh kunci sendiri) |
| iPhone / iPad (build sendiri) | Peta interaktif tampil normal (Apple Maps) |
| APK Android (development / preview / production) | Tampilan pengganti, bukan peta abu-abu kosong |

Tampilan pengganti di APK Android:

- **Tab Lokasi**: daftar TPS tetap lengkap (jarak dari posisimu, jam buka, rute ke Google Maps), geofence tetap
  berjalan; hanya kotak peta yang diganti keterangan.
- **Pemilih titik lokasi** (alamat & toko): tombol **Pakai lokasi saya** (GPS) atau pusat kota yang dipilih.

Ongkir **tidak bergantung pada peta**: dihitung dari kabupaten/kota asal dan tujuan. Titik lokasi hanya dianjurkan
(untuk kurir).

## Cara kerjanya

`app.config.ts` mencatat apakah build punya kunci peta (`extra.googleMapsConfigured`, hanya ya/tidak).
`src/lib/location/mapsAvailability.ts` membaca catatan itu: tanpa kunci, `TpsMap` dan `PinMap` di Android otomatis
memakai `MapUnavailable`. Kodenya tidak perlu diubah bila suatu saat kunci dipasang — cukup isi variabel lingkungan
`GOOGLE_MAPS_ANDROID_API_KEY` saat build lalu bangun ulang (Google mewajibkan akun penagihan untuk kunci itu).
