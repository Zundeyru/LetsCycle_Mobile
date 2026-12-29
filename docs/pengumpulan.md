# Pengumpulan GitKarya — LetCycle Mobile

Status per 29 Desember 2026. ✅ = sudah dicek dengan bukti di bawah, ⏳ = belum (perlu langkah kamu).

## Checklist akhir

| # | Butir | Status | Bukti |
|---|---|---|---|
| 1 | Clone bersih berjalan tanpa error | ✅ | (a) Salinan bersih berisi semua file yang akan masuk Git (tanpa `node_modules`): `npm ci` berhasil, `npx tsc --noEmit` exit 0, `npx expo lint` tanpa galat, `npx expo-doctor` **20/20**. (b) `git clone` dari GitHub (commit `dde1390`): `npm ci` 844 paket, tsc exit 0, lint tanpa galat. Ulangi (b) setelah push terakhir. |
| 2 | Semua modul terisi data demo | ✅ | `supabase/count_demo.sql` di database live: semua baris `ok = true` (14 produk aktif bergambar, 5 jenis sampah, 5 TPS, 6 berita, 5 pesanan & 5 pesanan masuk demo, 5 setoran, 5 wishlist, notifikasi, 2 ulasan, 4 pengiriman). Lihat [data-demo.md](data-demo.md). |
| 3 | Kedua akun demo bisa login | ✅ | Login lewat form di web (`npx serve dist`): `user@letcycle.test` dan `admin@letcycle.test` berhasil. Di HP (APK build `0242ae26`): keduanya berhasil. |
| 4 | Tidak ada gambar pecah | ✅ | Web: 50 layar (tamu 10, pengguna 28, admin 12) diperiksa otomatis, 0 gambar gagal dimuat. HP: screenshot semua menu, foto produk tampil. |
| 5 | Tidak ada localhost atau IP lokal di kode yang berjalan | ✅ | `src/`, `app.json`, `app.config.ts`, `eas.json`, `.env.production`, `supabase/functions`: tidak ada (hanya satu komentar di `authService.ts`). Kata `localhost` di bundle web berasal dari nilai bawaan library (supabase-js, expo-linking, pengurai URL), bukan dipakai aplikasi. |
| 6 | Tidak ada rahasia, `node_modules`, atau APK di Git | ✅ | Pindai semua file yang akan masuk Git: 0 `node_modules`/APK/AAB/`dist`/zip; tidak ada `service_role`, kunci Midtrans, kunci Supabase rahasia, token `sbp_`, service account Firebase, atau email pribadi. `.env.production` (URL + publishable key) dan `google-services.json` (konfigurasi klien Firebase) memang publik. |
| 7 | `app.apk` ada di Releases dan sudah dites di HP lain | ⏳ | Belum: buat APK baru (lihat di bawah), pasang di **HP lain**, jalankan daftar uji, unggah ke Releases. Build `0242ae26` sudah dites di HP sendiri (Realme RMX3867, Android 16): semua menu terbuka, tidak ada crash, offline aman. |
| 8 | `web-dist.zip` ada di Releases dan tampil normal | ⏳ | Zip sudah dibuat (2,3 MB, 136 file, `index.html` di root, path memakai `/`) dan diuji: diekstrak ke folder kosong → `npx serve .` → rute utama & dinamis menjawab 200. Belum diunggah ke Releases. |
| 9 | Video Instagram publik, menandai gitkarya.rajatransform.com, tautan di README | ⏳ | Ganti `[TAUTAN_INSTAGRAM]` di README dengan tautan video. |
| 10 | README lengkap dengan screenshot | ✅ | Bagian atas README: deskripsi, tech stack, akun demo, fitur, 10 screenshot (`docs/images/app-*.jpg`, tanpa data pribadi), cara menjalankan, video, rilis. Tinggal tautan Instagram (butir 9). |

## Urutan langkah yang tersisa

1. Commit dan push semua perubahan.
2. Build APK (dari kode terbaru, termasuk perbaikan tata letak kartu pesanan & riwayat setoran):

   ```bash
   npx eas-cli@latest build --profile preview --platform android
   ```

   Unduh hasilnya dari tautan EAS, lalu **ganti nama menjadi `app.apk`**.
3. Buat ulang versi web dari kode terbaru:

   ```bash
   npx expo export --platform web
   ```

   lalu buat `web-dist.zip` dari **isi** folder `dist` (bukan foldernya), dengan `index.html` tepat di root zip. Di
   Windows, jangan pakai "Send to → Compressed folder"/`Compress-Archive` bawaan PowerShell 5 bila zip akan dibuka di
   Linux (path memakai `\`); pakai 7-Zip, atau perintah di [Membuat web-dist.zip](#membuat-web-distzip). `web-dist.zip`
   dan `dist/` sudah di-ignore Git.
4. Jalankan [daftar uji di HP Android asli](#daftar-uji-di-hp-android-asli) di **HP lain**.
5. Buat [GitHub Release](#membuat-github-release).
6. Isi tautan Instagram di README, commit, push.

## Daftar uji di HP Android asli

Pasang `app.apk` di HP yang belum pernah memasang LetCycle. Aplikasi **tidak boleh menutup sendiri** di langkah mana pun.

| # | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|
| 1 | Pasang baru `app.apk`, buka | Layar awal: Masuk / Daftar / Lihat-lihat sebagai tamu | |
| 2 | Tamu: Beranda, Marketplace, detail produk, Lokasi, Berita | Produk demo bergambar, TPS tampil | |
| 3 | Login `user@letcycle.test` / `iqbal2018` | Masuk ke Beranda/Akun | |
| 4 | Semua tab: Beranda, Lokasi, Marketplace, Setoran, Akun | Terisi data demo, tidak ada layar putih | |
| 5 | Lokasi: izinkan lokasi | Jarak ke TPS muncul; tombol Rute membuka Google Maps | |
| 6 | Kamera: Setoran → Foto bukti → Ambil foto (atau goyangkan HP di Beranda) | Kamera terbuka, foto bisa dipakai | |
| 7 | Catat setoran (jenis, berat, TPS) | Muncul di riwayat "Menunggu ditimbang", teks tidak terpotong per huruf | |
| 8 | Marketplace → produk → keranjang → Checkout → pilih alamat demo | Ongkir per kg + biaya layanan 5% + total | |
| 9 | Buat Pesanan → Bayar dengan QRIS | QR muncul dengan pita **MODE UJI**; bayar lewat simulator sandbox → status Dibayar | |
| 10 | Pesanan Saya → pesanan Dikirim → Lacak paket | Nomor `LCX-…` dan riwayat perjalanan | |
| 11 | Toko Saya → Pesanan Masuk, Saldo | Nama pembeli tidak terpotong "Ma…", saldo tampil | |
| 12 | Notifikasi → Izinkan notifikasi | Izin diminta; banner hilang setelah diizinkan | |
| 13 | Logout, login `admin@letcycle.test` / `11223344` → Panel Admin | Semua menu admin terbuka | |
| 14 | Admin → Berita → terbitkan berita baru; tutup aplikasi di HP pengguna | Push "berita baru" masuk di HP (aplikasi tertutup), ketuk → membuka berita | |
| 15 | Tombol kembali Android dari layar dalam | Kembali ke layar sebelumnya, keluar aplikasi hanya dari tab utama | |
| 16 | Mode pesawat (matikan juga Wi-Fi) → buka beberapa layar → nyalakan lagi | Banner "Kamu sedang offline…", tidak menutup; data kembali saat online | |

## Membuat GitHub Release

1. Buka `https://github.com/Zundeyru/LetsCycle_Mobile` → **Releases** → **Draft a new release**.
2. **Choose a tag** → ketik `v1.0.0` → **Create new tag: v1.0.0 on publish** (target: `main`).
3. **Release title**: `v1.0.0 - Final Release`.
4. Deskripsi singkat, misalnya: fitur utama, akun demo (tautan ke README), cara memasang APK, cara menjalankan web.
5. Seret **`app.apk`** dan **`web-dist.zip`** ke kotak *Attach binaries*. Tunggu sampai keduanya selesai terunggah.
6. Centang **Set as the latest release** → **Publish release**.
7. Uji: unduh kedua file dari halaman rilis (di HP lain untuk APK), pastikan tautan di README → Releases membuka rilis ini.

## Membuat web-dist.zip

PowerShell (path di dalam zip memakai `/`, `index.html` di root):

```powershell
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

Menjalankan hasilnya: ekstrak `web-dist.zip` ke folder kosong, lalu `npx serve .` di folder itu. Berkas `serve.json`
(dari `public/serve.json`) mengarahkan rute dinamis seperti `/product/7` dan `/orders/15/tracking` ke halamannya,
sehingga membuka/me-refresh tautan langsung tidak 404.
