# Security Review — LetCycle Mobile (Week 14)

Tanggal pemeriksaan: 21 Desember 2026, diperbarui 23 Desember 2026 untuk Fase 1–6 (butir 12–17). Semua butir di bawah **diuji langsung**, bukan sekadar dicentang;
cara memeriksanya ditulis di kolom "Bukti" agar bisa diulang.

| # | Butir | Hasil | Bukti / cara memeriksa |
|---|---|---|---|
| 1 | Tidak ada API secret / private key di source code | ✅ | `grep` untuk `service_role`, `sb_secret_`, `-----BEGIN`, JWT panjang di seluruh repo (kecuali `node_modules`): hanya komentar yang menyebut `service_role` dipakai **di dalam** Edge Function `send-push` (dibaca dari `Deno.env`, sisi server). |
| 2 | File `.env` tidak pernah ter-commit | ✅ | `git log --all -- .env .env.local` kosong; `git log -p` tidak memuat `sb_secret_`/kunci privat. `.gitignore` memuat `.env` dan `.env*.local`. |
| 3 | Isi `EXPO_PUBLIC_*` aman dibaca publik | ✅ | `.env.development` / `.env.production` hanya berisi URL Supabase, **publishable key** (memang publik, akses dibatasi RLS), dan `EXPO_PUBLIC_APP_ENV`. Kedua file ini sengaja tidak di-ignore agar ikut ke EAS Build. |
| 4 | Debug/log nonaktif di production, log tanpa data pribadi | ✅ | Semua `console.*` (32 tempat) diganti `src/lib/logger.ts`: di production hanya `error`, dan teksnya **disamarkan** (JWT, email, push token, nomor HP, kunci Supabase → `[jwt]`, `[email]`, …). ErrorBoundary tidak menampilkan detail teknis ke pengguna (diuji: layar hanya "Terjadi kendala. Silakan coba lagi."). |
| 5 | Permission hanya yang dipakai | ✅ | `npx expo config --type introspect` (APP_ENV=production, diulang 23 Des). Android: INTERNET, VIBRATE, CAMERA, lokasi COARSE/FINE (saat aplikasi dibuka), READ_EXTERNAL_STORAGE (dipakai `requestMediaLibraryPermissionsAsync` di Android ≤ 12), READ_MEDIA_IMAGES + READ_MEDIA_VISUAL_USER_SELECTED (Android 13+: pilih foto; `expo-media-library` dibatasi `granularPermissions: ["photo"]` untuk menyimpan QRIS). **Diblokir** (`android.blockedPermissions`): RECORD_AUDIO, ACCESS_BACKGROUND_LOCATION, WRITE_EXTERNAL_STORAGE, dan SYSTEM_ALERT_WINDOW (khusus build production; overlay dev saja). POST_NOTIFICATIONS ditambahkan oleh library expo-notifications saat build. |
| 6 | Teks izin berbahasa Indonesia & menjelaskan alasan | ✅ | iOS Info.plist hasil introspeksi: kamera, galeri, **simpan ke galeri** ("menyimpan gambar QRIS pembayaran…"), lokasi, sensor gerak, Face ID — semuanya Bahasa Indonesia. Mikrofon dimatikan (`microphonePermission: false`). Key lokasi "selalu" tidak bisa dihapus lewat plugin expo-location, jadi teksnya menjelaskan bahwa LetCycle **hanya** memakai lokasi saat aplikasi dibuka; background location tidak diaktifkan. Satu-satunya teks Inggris: `NSLocalNetworkUsageDescription` dari Expo Dev Launcher (development build). |
| 7 | Semua endpoint HTTPS | ✅ | Tidak ada `http://` di `src/` (selain localhost di komentar). `app.config.ts` menolak URL Supabase non-HTTPS untuk build preview/production, dan `src/lib/supabase/client.ts` menolak lagi saat runtime bila build production. Diuji: `APP_ENV=production EXPO_PUBLIC_SUPABASE_URL=http://…` → konfigurasi gagal dibaca. |
| 8 | Sesi disimpan dengan cara yang direkomendasikan | ✅ | Native: sesi Supabase di **SecureStore** (Keychain/Keystore, dipecah per 2 KB — `secureSessionStorage.ts`). AsyncStorage hanya untuk data non-rahasia (preferensi, draf, filter) — lihat `partialize` di `appStore.ts`. Web: penyimpanan bawaan supabase-js. |
| 9 | RLS menolak akses data milik user lain (dua akun) | ✅ | Uji dengan `user@letcycle.test` vs `admin@letcycle.test` (hasil di bawah). |
| 10 | File sisa yang tidak dipakai dihapus | ✅ | `src/data/` (users.txt, session.txt berisi hash demo) sudah tidak ada. Pemindaian modul yang tidak pernah diimpor: 0 file (dua komponen baru yang sempat belum terpakai — `ErrorState`, `Skeleton` — langsung dipakai). |
| 11 | Data tersimpan yang rusak tidak membuat crash | ✅ | Ditemukan saat review: `marketplaceFilter` rusak (`null`) di AsyncStorage membuat Marketplace crash berulang. `merge` di `appStore.ts` kini memvalidasi setiap field; diuji ulang — Marketplace tampil normal. |
| 12 | Kunci pembayaran & server hanya di secret Edge Function | ✅ | `MIDTRANS_SERVER_KEY_SANDBOX`, `MIDTRANS_SIGNATURE_KEY_SANDBOX`, `SEND_PUSH_SECRET` disimpan dengan `supabase secrets set` (daftar hanya menampilkan digest). Tidak ada di `EXPO_PUBLIC_*`, kode aplikasi, atau Git. Harga, ongkir, status bayar, dan saldo hanya diubah di database/Edge Function. |
| 13 | Webhook & fungsi server menolak pemanggil tak sah | ✅ | `midtrans-webhook`: tanda tangan SHA-512 salah → 401; status dicek ulang ke Midtrans; nominal/lingkungan harus cocok; notifikasi ganda tidak menggandakan. `create-qris`/`check-payment` tanpa login → 401. `send-push` tanpa / dengan secret salah → 401 (diuji 23 Des). |
| 14 | Firebase: hanya pengenal publik di repo | ✅ | `google-services.json` (pengenal publik, boleh di-commit menurut dokumentasi Expo). Kunci **service account FCM V1** hanya diunggah ke EAS (`eas credentials`), tidak disimpan di proyek; `.gitignore` memuat `*firebase-adminsdk*.json` dan `*service-account*.json`. Kunci yang sempat terkirim lewat chat **sudah dihapus** di Google Cloud (Service accounts → Keys: "No keys" sebelum kunci baru dibuat), dan peran akun dibatasi ke *Firebase Cloud Messaging API Admin*. |
| 15 | Fungsi `security definer` baru aman | ✅ | Semua fungsi baru Fase 3–5: `set search_path = ''`, memeriksa pelaku, hak eksekusi dicabut dari `public`/`anon`; fungsi internal & `service_role` tidak bisa dipanggil pengguna (uji PGlite + panggilan baca-saja ke database live: `payment_apply_status`, `payment_begin`, fungsi admin → HTTP 403). |
| 16 | Tabel baru memakai RLS & data pribadi terbatas | ✅ | `shop_locations` (pemilik/admin), `payments` (pembeli/admin, tanpa hak tulis), `couriers`, `shipments`, `shipment_events` (tidak bisa diubah), `withdrawal_accounts` (nomor rekening lengkap, **hanya admin**). Kurir baru melihat nama/HP/alamat penerima setelah mengambil tugas. Log admin & notifikasi tidak memuat nomor rekening lengkap. |
| 17 | Tidak ada jalan "bayar gratis" | ✅ | `pay_order` (dipakai web) selalu menolak; UPDATE `orders` langsung ditolak (HTTP 403 di database live). Saldo lama (uang simulasi) = Rp0 untuk semua akun yang diperiksa. |

## Hasil uji RLS dua akun

Dijalankan dengan supabase-js memakai publishable key (sama persis dengan aplikasi), tanpa service role.

| Tabel / aksi | Hasil |
|---|---|
| `deposits`, `addresses`, `notifications`, `cart_items`, `push_tokens`, `wishlists`: user membaca baris milik admin | **0 baris** (mis. notifikasi: admin punya 3, user membaca 0) |
| Tamu (tanpa login) membaca `deposits` | ditolak (HTTP 401) |
| `orders`: user hanya melihat pesanan yang ia beli **atau** ia jual | Pesanan yang bukan miliknya sebagai pembeli/penjual: **0**. (Pesanan LC-261220-0002 terlihat karena user adalah penjualnya — benar.) |
| User mengubah profil admin (`update profiles`) | **0 baris** terubah |
| User mengubah setoran admin | **0 baris** terubah |
| RPC `admin_list_users` oleh user biasa | ditolak: "Hanya admin yang boleh melakukan aksi ini." (admin: diizinkan) |
| Storage: user mengunggah PNG ke folder avatar admin | ditolak: *new row violates row-level security policy* (kontrol: ke folder sendiri diizinkan, file kontrol dihapus lagi) |
| Profil publik (`full_name`, `shop_name`, `avatar_path`) | sengaja **terbaca semua orang** agar foto & nama toko tampil di produk/ulasan; nomor HP tidak ditampilkan di aplikasi |

## Catatan & sisa risiko

- Publishable key memang tertanam di APK; keamanan data bergantung pada RLS (sudah diuji di atas). Jangan pernah
  menaruh `service_role` di `.env*` — hanya di secret Edge Function (`supabase secrets set`).
- Kebijakan RLS didefinisikan di repo web (LetsCycle_Web); perubahan kebijakan di sana perlu diuji ulang dengan
  langkah tabel di atas.
- "Simpan QR" (`expo-media-library`) meminta izin **tulis** galeri saja. Karena `WRITE_EXTERNAL_STORAGE` diblokir,
  penyimpanan di Android 9 ke bawah kemungkinan gagal (ada alternatif: pindai dari layar / salin tautan QR).
- Nomor rekening lengkap tersimpan di database (tabel khusus admin) karena transfer dilakukan manual; hapus berkala bila
  tidak lagi dibutuhkan.
- `requestMediaLibraryPermissionsAsync` membuat izin READ_EXTERNAL_STORAGE tetap ada untuk Android ≤ 12. Bila
  kelak hanya memakai *photo picker* sistem, izin ini bisa diblokir juga.
