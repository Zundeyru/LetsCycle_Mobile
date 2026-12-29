# Setup pembayaran, pengiriman, dan tarik saldo

Panduan lengkap untuk menyalakan alur: **checkout → QRIS Midtrans → kurir LetCycle → pesanan diterima →
tarik saldo**. Database dipakai bersama LetCycle Web, jadi semua perubahan dibuat sebagai migrasi baru yang
aman dijalankan ulang dan tidak menghapus data.

> Kunci Midtrans dan `service_role` **hanya** disimpan sebagai secret Edge Function. Jangan pernah menaruhnya
> di `.env`, `EXPO_PUBLIC_*`, kode aplikasi, chat, atau Git.

Tautan dashboard di bawah langsung ke proyek LetCycle (`plnajhhocslogobtsext`).

## 1. Migrasi database (berurutan)

Buka **SQL Editor**: <https://supabase.com/dashboard/project/plnajhhocslogobtsext/sql/new>. Tempel isi
setiap file, lalu tekan *Run*, satu per satu sesuai urutan. Semua aman dijalankan ulang.

| # | File | Isi | Status di proyek live (23 Des 2026) |
|---|---|---|---|
| 1 | `20261220000000_mobile_additions.sql` | Tambahan mobile (notifications.data, dll.) | sudah |
| 2 | `20261221000000_push_notifications.sql` | Push: token, preferensi, trigger `dispatch_push` | **belum** (kolom `push_tokens.prefs` belum ada) |
| 3 | `20261222000000_home_stats.sql` | Statistik beranda | sudah |
| 4 | `20261223000000_shipping_zones.sql` | 119 kota Jawa, pin alamat/toko, ongkir per kg × zona | sudah |
| 5 | `20261224000000_cheaper_shipping_rates.sql` | Tarif ongkir lebih murah | sudah |
| 6 | `20261225000000_payments_qris.sql` | Uang simulasi → Rp0, tabel `payments`, QRIS | sudah |
| 7 | `20261226000000_shipments_couriers.sql` | Kurir, `shipments`, `shipment_events`, Realtime | sudah |
| 8 | `20261227000000_withdrawals_manual.sql` | Tarik saldo manual + rekening khusus admin | **belum** |

Cek cepat setelah menjalankan:

```sql
select payment_environment, rate_reguler_same_city, eta_days_same_city from public.app_settings;  -- sandbox, 5000, 1
select count(*) from public.cities;                                                               -- 119
select to_regclass('public.withdrawal_accounts');                                                 -- tidak null
```

**Catatan untuk web:** kalau `setup.sql` milik web dijalankan ulang, fungsi lama `request_withdrawal` (3 argumen)
akan terbuat lagi di samping versi baru. Setelah itu jalankan ulang migrasi #8.

## 2. Midtrans (Sandbox)

1. Masuk ke <https://dashboard.midtrans.com> dan pilih lingkungan **Sandbox**.
2. Buka **Settings → Access Keys**. Salin **Server Key** (`SB-Mid-server-…`) dan, kalau ada, **Signature Secret Key**.
   *Client Key* tidak dipakai.
3. Buka **Settings → Payment → Notification URL**, lalu isi **Payment Notification URL** dengan:
   ```
   https://plnajhhocslogobtsext.supabase.co/functions/v1/midtrans-webhook
   ```
   Simpan. (Di dashboard versi lama menu ini bernama *Settings → Configuration*.)

## 3. Secret & deploy Edge Function

Jalankan di terminal, di folder proyek. `login` membuka browser; jangan menempel token di chat.

```bash
npx supabase login
npx supabase secrets set MIDTRANS_SERVER_KEY_SANDBOX=<Server Key Sandbox> --project-ref plnajhhocslogobtsext
npx supabase secrets set MIDTRANS_SIGNATURE_KEY_SANDBOX=<Signature Secret Key> --project-ref plnajhhocslogobtsext

npx supabase functions deploy create-qris --project-ref plnajhhocslogobtsext
npx supabase functions deploy check-payment --project-ref plnajhhocslogobtsext
npx supabase functions deploy midtrans-webhook --no-verify-jwt --project-ref plnajhhocslogobtsext
```

- Kalau CLI menolak dengan "Confirmation required", tambahkan `--yes` setelah memastikan perintahnya benar.
- `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` sudah disediakan Supabase untuk setiap fungsi, jadi tidak perlu diisi.
- `--no-verify-jwt` **hanya** untuk webhook, karena yang memanggilnya server Midtrans. Keamanannya berasal dari
  verifikasi `signature_key`, lalu status dicek ulang ke Midtrans sebelum database diubah.
- Daftar secret dan fungsi bisa dilihat di <https://supabase.com/dashboard/project/plnajhhocslogobtsext/functions>.

Status live (23 Des 2026): kedua secret Sandbox tersimpan, dan ketiga fungsi pembayaran sudah dideploy.

## 4. Push notification (agar notifikasi muncul di HP)

Semua notifikasi (pesanan dibayar, tugas kurir, paket diantar, penarikan) disimpan di tabel `notifications`.
Push ke HP dikirim lewat jalur Week 11: trigger `dispatch_push` → Edge Function `send-push` → Expo Push.

Status live: **migrasi #2 belum dijalankan, `send-push` belum dideploy, dan secret-nya belum ada**. Akibatnya
notifikasi hanya muncul di layar Notifikasi dalam aplikasi, tidak sebagai push. Migrasi #2 boleh dijalankan
kapan saja: migrasi #4–#8 tidak bergantung padanya. Langkah lengkapnya ada di [week11-push.md](week11-push.md):
Vault `send_push_url` dan `send_push_secret`, secret `SEND_PUSH_SECRET`, lalu
`npx supabase functions deploy send-push --no-verify-jwt --project-ref plnajhhocslogobtsext`.

## 5. Kurir LetCycle

Kurir adalah akun LetCycle biasa yang ditunjuk admin. Bukan JNE, J&T, atau ekspedisi lain.

1. Admin membuka **Akun → Panel Admin → Kurir**, mencari pengguna, lalu menekan **Jadikan kurir**.
2. Kurir membuka **Akun → Mode Kurir** (menu ini hanya muncul untuk kurir aktif).
3. Alurnya:
   - Penjual: **Proses Pesanan** → **Siap Dijemput Kurir**. Nomor `LCX-…` dibuat, dan semua kurir aktif diberi tahu.
   - Kurir: **Ambil Tugas** → **Paket Sudah Dijemput** (pesanan menjadi *Dikirim*) → kota transit → **Mulai Antar** → **Paket Terkirim**.
   - Pembeli: **Pesanan Diterima**.
4. Pembeli membuka **Lacak Paket**; riwayat bertambah sendiri lewat Realtime.

Perkiraan tiba dihitung dari zona ongkir (`eta_days_*` di `app_settings`, bawaan 1/2/3 hari). Angka ini
ditampilkan sebagai perkiraan. Admin bisa mengubahnya, misalnya:
`update public.app_settings set eta_days_other_province = 4;`

## 6. Tarik saldo (transfer manual)

- Saldo hanya berasal dari **subtotal** pesanan yang sudah diterima pembeli. Ongkir tidak masuk ke saldo.
- Penjual mengajukan penarikan di **Toko Saya → Saldo & Penarikan**. Saldo langsung dicadangkan.
- Admin membuka **Panel Admin → Penarikan**, menyalin nomor rekening, lalu **mentransfer sendiri** lewat bank atau
  e-wallet LetCycle. Setelah itu admin menekan **Sudah Ditransfer** dan mengisi nomor referensi, atau **Tolak** dengan
  alasan (saldo kembali). Penarikan tidak bisa diproses dua kali, dan semuanya tercatat di `admin_logs`.
- Di **sandbox** saldo berasal dari pembayaran uji, jadi **jangan transfer uang sungguhan**. Aplikasi menampilkan
  "MODE UJI, tidak ada uang yang ditransfer".

## 7. Uji di Sandbox (tanpa uang sungguhan)

1. Checkout produk dari satu toko. Layar **Bayar dengan QRIS** terbuka dengan pita "MODE UJI".
2. Tekan **Salin tautan QR**, buka <https://simulator.sandbox.midtrans.com/v2/qris/index>, tempel tautannya, lalu bayar.
3. Dalam beberapa detik muncul **Pembayaran berhasil**, dan penjual diberi tahu.
4. Lanjutkan dengan alur kurir (bagian 5) dan tarik saldo (bagian 6).

Kalau status tidak berubah, aplikasi tetap mengecek ke server tiap 10 detik. Log fungsi bisa dilihat di
<https://supabase.com/dashboard/project/plnajhhocslogobtsext/functions> → pilih fungsi → *Logs*.

## 8. Pindah dari `sandbox` ke `production`

Lakukan hanya setelah akun Midtrans Production disetujui.

1. Di MAP, pilih **Production** → **Settings → Access Keys**. **Buat ulang** kuncinya kalau pernah terlihat orang
   lain, lalu salin Server Key dan Signature Secret Key.
2. Simpan sebagai secret:
   ```bash
   npx supabase secrets set MIDTRANS_SERVER_KEY_PRODUCTION=<...> --project-ref plnajhhocslogobtsext
   npx supabase secrets set MIDTRANS_SIGNATURE_KEY_PRODUCTION=<...> --project-ref plnajhhocslogobtsext
   ```
3. Di MAP Production, buka **Settings → Payment → Notification URL** dan isi URL webhook yang sama.
4. Di SQL Editor:
   ```sql
   update public.app_settings set payment_environment = 'production';
   ```

Akibatnya:
- Pita "MODE UJI" hilang.
- QR sandbox tidak dipakai lagi.
- Saldo penjual hanya menghitung pembayaran production. Riwayat sandbox tetap ada, tapi tidak dihitung.

Untuk kembali ke mode uji: `update public.app_settings set payment_environment = 'sandbox';`

## 9. Hasil uji menyeluruh (Fase 6, 23 Des 2026)

Ditulis apa adanya. "Belum diuji" berarti butuh HP sungguhan, email asli, atau transaksi di database live.

| Skenario | Hasil |
|---|---|
| Daftar → kode email → selamat datang | Layar kode, tautan kedaluwarsa, dan layar selamat datang lolos di web (13/13). Email asli: **belum diuji** |
| Alamat & toko dengan pin → ongkir sesuai rumus | Database lolos (contoh: 2 kg × Rp7.000 = Rp14.000, sama di quote & checkout). UI dengan data live: **belum diuji** |
| QRIS sandbox → lunas otomatis → notifikasi penjual | Database + webhook lolos; layar bayar lolos (data tiruan). Pembayaran sungguhan lewat simulator: **belum diuji** (belum ada pembayaran di live) |
| Siap dijemput → notifikasi kurir → update langsung di HP pembeli | Database + layar lolos (data tiruan). Dua HP dengan Realtime: **belum diuji** (belum ada kurir di live) |
| Diterima → saldo = subtotal → tarik → admin menandai ditransfer | Database + layar lolos. Live: **belum diuji** (migrasi #8 belum dijalankan) |
| QR kedaluwarsa, pembayaran terlambat, webhook ganda | Database lolos (percobaan ke-2, `refund_needed` + admin diberi tahu, notifikasi tidak ganda) |
| Pembeli tidak bisa menandai lunas; pengguna lain tidak bisa membaca data orang lain | Lolos di database uji **dan** live (baca-saja: `pay_order`/`payment_*`/UPDATE ditolak; pesanan, alamat, pin, notifikasi, penarikan hanya milik sendiri) |
| Saldo semua akun lama Rp0, riwayat lama masih ada | Lolos di live (user & admin Rp0; 3 pesanan lama berlabel simulasi) |
| Web masih bisa login, melihat produk, melihat pesanan | Lolos (halaman web disajikan lokal tanpa mengubah repo web: Marketplace, login, Pesanan Masuk) |

Uji otomatis yang dijalankan:
- 7 rangkaian uji database (PGlite): **322 pemeriksaan**, termasuk satu alur lengkap 4 peran dari checkout sampai
  dana ditransfer;
- helper Midtrans: tanda tangan SHA-512 dicek terhadap Node crypto;
- uji layar web untuk Fase 1, 3, 4, dan 5;
- 21 pemeriksaan baca-saja di database live;
- uji web LetCycle.
