# QA Checklist — LetCycle Mobile 1.0.0 (Week 14, diperbarui 23 Des 2026)

Dua tahap:

1. **Otomatis di web (selesai)** — build produksi web (`npx expo export -p web`) diuji dengan Chrome headless
   (viewport HP 390×844, profil browser bersih per skrip). Membuktikan logika, navigasi, data, dan penanganan error.
2. **Manual di HP (belum)** — APK `preview` (bukan Expo Go) dipasang di HP fisik. Wajib untuk hal yang tidak ada di
   web: push, sensor (kompas, goyang), peta native, tombol back Android, ukuran font sistem, keyboard sungguhan.

Status: ✅ lolos · ❌ gagal · ⏳ belum diuji · ➖ tidak berlaku di web.

## A. Otomatis (web, build produksi)

| Skenario | Perangkat | Hasil | Bukti | Bug ditemukan |
|---|---|---|---|---|
| Login, logout, guard + kembali ke layar asal, sesi rusak (401) → keluar otomatis | Chrome 390×844 | ✅ 17/17 (regresi W5–12) | skrip `regresi-w9-12.mjs` | – |
| Setoran: GET, refresh, error offline, ringkasan, draf setelah restart, kamera → foto bukti | Chrome 390×844 | ✅ | sda. | Form Setoran dipasang ulang saat riwayat dimuat (fokus/keyboard hilang) — **diperbaiki** |
| Beranda (tamu & user), semua menu & tautan, Wishlist di Marketplace | Chrome 390×844 | ✅ 24/24 | `e2e-home.mjs` | – |
| Lokasi: izin, GPS, urutan jarak, geofence, watch berhenti saat blur | Chrome 390×844 (GPS emulasi) | ✅ 20/20 | `e2e-location2.mjs` | – |
| Notifikasi: daftar, badge, ketuk → detail pesanan, tandai dibaca | Chrome 390×844 | ✅ 11/11 | `e2e-notif2.mjs` | – |
| Background ↔ foreground 5×: listener tidak ganda, lokasi berhenti, muat ulang > 60 dtk | Chrome 390×844 | ✅ 9/9 | `leak-appstate.mjs` | – |
| **Offline** → banner global, online → hilang | Chrome 390×844 | ✅ | `b3-errors.mjs` | – |
| **Timeout** (request menggantung) → "Koneksi bermasalah" ±16 dtk, bagian lain tetap tampil, Coba lagi berhasil | Chrome 390×844 | ✅ | sda. | Satu request lambat menahan seluruh Beranda; coba ulang berlapis (8 percobaan) — **diperbaiki** |
| **5xx GET** → "Layanan sedang bermasalah", diulang otomatis maks. 3× lalu berhenti | Chrome 390×844 | ✅ (4 percobaan) | sda. | – |
| **5xx POST** → tidak diulang otomatis, layar galat + Coba lagi → pulih | Chrome 390×844 | ✅ (1 percobaan) | sda. | – |
| **Respons rusak** → "Data dari server tidak sesuai", tidak crash | Chrome 390×844 | ✅ | sda. | – |
| **Kondisi tak terduga**: produk sudah dihapus → toast + kembali ke Marketplace | Chrome 390×844 | ✅ | sda. | – |
| **ErrorBoundary**: galat render → "Terjadi kendala. Silakan coba lagi." tanpa detail teknis | Chrome 390×844 | ✅ | `b3-errors.mjs boundary` | Data tersimpan rusak membuat Marketplace crash berulang — **diperbaiki** |
| Responsif: 5 layar × HP kecil 360×640, HP besar 430×932, tablet 800×1280 | Chrome | ✅ | `docs/ui-guidelines.md` bagian 6 | "Rp 5.2…" & label "Marketpla…" terpotong di 360 dp — **diperbaiki** |
| RLS dua akun (user vs admin) | supabase-js | ✅ | `docs/security-review.md` | – |
| Performa & memori (uji ulang Week 13) | Chrome, CPU 4× | ✅ | `docs/performance.md` | 3 temuan, semua diperbaiki |
| Layar awal Masuk / Daftar / Tamu: tiga tombol selaras, kembali dari login/daftar, pilihan tamu diingat, tautan langsung, keluar → layar awal | Chrome 390×844 | ✅ 16/16 | `guest-ui.mjs` | Setelah keluar langsung ke login (bukan pilihan) — **diperbaiki** |
| Kode email: 6 kotak, tempel, kode salah, tautan kedaluwarsa, Selamat datang sekali | Chrome 390×844 | ✅ 13/13 | `f1-test.mjs` | Pesan tautan kedaluwarsa hilang sebelum terbaca — **diperbaiki** |
| Bayar QRIS (respons server ditiru): QR, hitung mundur, salin tautan, cek status, berhasil, QR kedaluwarsa → QR baru, galat 409, label Simulasi | Chrome 390×844 | ✅ 22/22 | `f3-pay.mjs` | Pesan galat server diganti pesan umum — **diperbaiki** |
| Kurir & lacak paket (ditiru): detail pesanan, salin nomor, lacak paket, siap dijemput, Mode Kurir sampai terkirim, Admin Kurir | Chrome 390×844 | ✅ 34/34 | `f4-ui.mjs` | – |
| Saldo & penarikan (ditiru): MODE UJI, ajukan, riwayat status, Admin Penarikan (salin rekening, ditransfer, tolak) | Chrome 390×844 | ✅ 18/18 | `f5-ui.mjs` | Teks checkout "pembayaran disimulasikan" tertinggal — **diperbaiki** |
| Database Fase 2–5 + alur 4 peran (checkout → QRIS → kurir → diterima → tarik → ditransfer), webhook ganda/terlambat, privasi | PGlite | ✅ 322 pemeriksaan | `docs/setup-pembayaran-pengiriman.md` bagian 9 | Fungsi bisa terpanggil per kolom di skrip uji (bukan aplikasi) — dicatat |
| Database live (baca-saja): privasi, bayar sendiri ditolak, saldo lama Rp0; LetCycle Web login/produk/pesanan | supabase-js, Chrome | ✅ 21/21 + 5/5 | sda. | – |

**Skenario error + recovery yang didokumentasikan:** request TPS dibuat menggantung → setelah ±16 detik kartu TPS
menampilkan "Koneksi bermasalah. Periksa jaringan lalu coba lagi." sementara kontribusi, harga, dan berita tetap
tampil → koneksi dipulihkan → tekan **Coba lagi** → daftar TPS tampil. Tidak ada error JS.

## B. Manual di HP (APK preview) — isi setelah build

Perangkat yang disarankan: 1 HP Android kecil (≤ 5,5"), 1 HP besar, 1 tablet/emulator tablet.

| Skenario | Perangkat | Hasil | Bukti (tangkapan/video) | Bug ditemukan |
|---|---|---|---|---|
| Login, Beranda, Setoran (catat + foto), Marketplace beli s.d. checkout, Toko Saya tambah produk, Pesanan, Akun | | ⏳ | | |
| Navigasi antarhalaman & **tombol back Android** (menutup modal dulu) | | ⏳ | | |
| Online, mode pesawat (banner offline), koneksi lambat | | ⏳ | | |
| Izin kamera / lokasi / notifikasi: **izinkan** dan **tolak** (pesan & tombol Pengaturan) | | ⏳ | | |
| Push diterima & membuka halaman tujuan (butuh migrasi Week 11) | | ⏳ | | |
| Peta, GPS, geofence, **kompas**, kamera, **goyang** | | ⏳ | | |
| Font sistem **1,3×** dan 1,5×: tab bar, chip, kartu kontribusi tidak terpotong | | ⏳ | | |
| **Keyboard** tidak menutup form: daftar, catat setoran, tambah produk, alamat, edit profil; tombol "Berikutnya" pindah input | | ⏳ | | |
| HP kecil, HP besar, tablet portrait | | ⏳ | | |
| Performa HP: startup, FPS scroll Marketplace & peta, RAM (performance.md bagian 8) | | ⏳ | | |

### Fitur baru (Fase 1–6) — butuh APK, akun pembeli/penjual/kurir/admin, dan 2 HP

| Skenario | Perangkat | Hasil | Bukti (tangkapan/video) | Bug ditemukan |
|---|---|---|---|---|
| Pasang baru → layar Masuk / Daftar / Tamu; tamu diingat; keluar → layar awal | | ⏳ | | |
| Daftar → kode di email → Selamat datang; tautan email membuka aplikasi (bukan 127.0.0.1) | | ⏳ | | |
| Alamat: pilih kota, pin, "Pakai lokasi saya"; toko: kota & pin; ongkir checkout = ongkir di pesanan | | ⏳ | | |
| QRIS sandbox: bayar lewat simulator → "Pembayaran berhasil" otomatis; penjual diberi tahu; Simpan QR; QR kedaluwarsa → QR baru | | ⏳ | | |
| Kurir (2 HP): siap dijemput → kurir ambil → jemput → transit → antar → terkirim; Lacak paket di HP pembeli berubah sendiri; Buka Rute & Telepon | | ⏳ | | |
| Diterima → saldo = subtotal; ajukan penarikan → admin Sudah Ditransfer / Tolak (saldo kembali) | | ⏳ | | |
| Push: Pengaturan → Kirim notifikasi uji; notifikasi pesanan/kurir/penarikan membuka layar yang tepat | | ⏳ | | |
