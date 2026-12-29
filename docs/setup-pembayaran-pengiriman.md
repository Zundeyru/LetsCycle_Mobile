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

| # | File | Isi | Status di proyek live (diperiksa 29 Des 2026) |
|---|---|---|---|
| 1 | `20261220000000_mobile_additions.sql` | Tambahan mobile (notifications.data, dll.) | sudah |
| 2 | `20261221000000_push_notifications.sql` | Push: token, preferensi, trigger `dispatch_push` | sudah |
| 3 | `20261222000000_home_stats.sql` | Statistik beranda | sudah |
| 4 | `20261223000000_shipping_zones.sql` | 119 kota Jawa, pin alamat/toko, ongkir per kg × zona (versi awal Reguler/Kargo) | sudah |
| 5 | `20261224000000_cheaper_shipping_rates.sql` | Tarif ongkir lebih murah | sudah |
| 6 | `20261225000000_payments_qris.sql` | Uang simulasi → Rp0, tabel `payments`, QRIS | sudah |
| 7 | `20261226000000_shipments_couriers.sql` | Kurir, `shipments`, `shipment_events`, Realtime | sudah |
| 8 | `20261227000000_withdrawals_manual.sql` | Tarik saldo manual + rekening khusus admin | sudah |
| 9 | `20261228000000_push_diagnostics.sql` | Jejak kiriman push (`push_deliveries`), receipt Expo, berita ke semua pengguna aktif, Panel Admin → Cek notifikasi | sudah |
| 10 | `20261229000000_simple_shipping_per_kg.sql` | Ongkir sederhana: berat (kg, dibulatkan ke atas) × tarif wilayah Rp4.000 / Rp6.000 / Rp8.000, pembagi volume 5.000, tanpa Reguler/Kargo | sudah |
| 11 | `20261230000000_admin_fee.sql` | Biaya admin 5% dari subtotal (dipotong dari penjual, dikunci di pesanan), `seller_balance` setelah potongan, Panel Admin → Pendapatan & Tarif & biaya | sudah |
| 12 | `20261231000000_buyer_service_fee.sql` | Biaya layanan pembeli 5% dari subtotal (ditambahkan ke total & nominal QRIS, dikunci di pesanan), `buyer_fee_quote`, `admin_revenue_split`, `admin_update_fees` 5 argumen | sudah |
| 13 | `20270101000000_show_sold_out_products.sql` | Produk stok habis tetap terlihat di marketplace (label "Stok habis", tidak bisa dibeli); draf & produk diturunkan admin tetap tersembunyi | **belum** |

> **PERINGATAN urutan migrasi.** Beberapa migrasi mengganti fungsi yang sama:
> `shipping_breakdown` (#4 → **#10**) dan `seller_balance` (#6 → #8 → **#11**), serta `admin_revenue` (#11 → **#12**). Menjalankan ulang migrasi lama
> (#4, #6, #8, atau `setup.sql` milik web) **mengembalikan fungsi itu ke versi lama**: ongkir kembali Reguler/Kargo,
> atau saldo tidak lagi dipotong biaya admin. Jalankan migrasi baru **paling akhir**, dan setiap kali menjalankan ulang
> migrasi lama, **jalankan ulang #10, #11, dan #12** sesudahnya.

Cek cepat setelah menjalankan:

```sql
select payment_environment, rate_same_city, rate_same_province, rate_other_province, volumetric_divisor, admin_fee_percent, buyer_fee_percent
from public.app_settings;                                        -- sandbox, 4000, 6000, 8000, 5000, 5.00, 5.00
select count(*) from public.cities;                              -- 119
select to_regclass('public.withdrawal_accounts'), to_regclass('public.push_deliveries');   -- keduanya tidak null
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

Status live (pengecekan baca-saja 29 Des 2026):

| Bagian | Hasil |
|---|---|
| Migrasi #2 (kolom `push_tokens.prefs`), trigger `news_notify_published` & `notifications_push` | ada, aktif |
| Vault `send_push_url` (alamat benar) & `send_push_secret`; secret Edge Function `SEND_PUSH_SECRET` (sama) | ada |
| `send-push` terdeploy; `dispatch_push` → `send-push` | ya; 34 panggilan HTTP 200 |
| **HP terdaftar (`push_tokens`)** | **0** → `send-push` menjawab `{"sent":0,"reason":"no_tokens"}` |
| Riwayat "Berita baru" 7 hari | 0, walau ada 1 berita terbit (fungsi lama hanya menulis untuk pemilik token) |

**Titik putus:** belum ada HP yang terdaftar. Lembar izin hanya muncul sekali (tombol "Nanti" membuatnya tidak
muncul lagi), dan kegagalan mengambil token tidak terlihat. Perbaikan (migrasi #9 + kode aplikasi):

- Layar **Notifikasi** menampilkan ajakan **Izinkan notifikasi** (atau **Buka pengaturan HP** bila ditolak permanen)
  selama HP belum terdaftar.
- Berita terbit membuat riwayat untuk **semua pengguna aktif**; push hanya ke HP yang mengaktifkan kategori Berita;
  berita yang diedit / diterbitkan ulang tidak dikirim lagi.
- `send-push` mencatat setiap kiriman di `push_deliveries` (hanya admin): `no_tokens`, `request_error`,
  `ticket_error`, `ticket_ok` → setelah ±15 menit **receipt** Expo → `receipt_ok` / `receipt_error`, beserta kodenya
  (tanpa token lengkap). Tiket "ok" bukan bukti sampai ke HP.
- **Panel Admin → Cek notifikasi**: status jalur, jumlah HP terdaftar, 10 kiriman terakhir + arti galatnya,
  **Kirim uji ke HP ini**, dan **Cek tanda terima**.

Setelah menjalankan migrasi #9, deploy ulang `send-push`:
`npx supabase functions deploy send-push --no-verify-jwt --project-ref plnajhhocslogobtsext`.

**Firebase untuk APK Android:** `google-services.json` di folder proyek (paket `com.letcycle.mobile`, proyek Firebase
`letcycle-mobile`) dan `android.googleServicesFile` di `app.config.ts`. Kunci **FCM V1** dipasang di EAS (bukan di
proyek): `npx eas-cli@latest credentials` → Android → production → Google Service Account → Manage your Google Service
Account Key for Push Notifications (FCM V1) → Set up … → Upload a new service account key. Lalu build ulang:
`npx eas-cli@latest build --profile preview --platform android`. Push jarak jauh tidak bisa diuji di Expo Go.

## 4b. Ongkir & biaya admin

**Ongkir** (migrasi #10, dihitung `shipping_breakdown` untuk `shipping_quote` dan `checkout`):

```
berat paket = yang lebih besar antara timbangan dan (panjang × lebar × tinggi cm ÷ 5.000), dibulatkan ke atas, minimal 1 kg
ongkir      = berat paket × tarif wilayah   (sesama kota Rp4.000 · sesama provinsi Rp6.000 · beda provinsi Rp8.000 per kg)
```

Contoh beda provinsi: 25 kg dus 40×30×30 → Rp200.000 · 8 kg dus 70×50×40 (volume 28 kg) → Rp224.000 ·
4 kg dus 30×30×20 → Rp32.000 · 0,8 kg dus 20×15×10 → Rp8.000. Pesanan lama tidak berubah.

**Biaya admin di kedua pihak** (migrasi #11 dan #12), keduanya dari subtotal produk dan dikunci di pesanan saat checkout:

- **Penjual**: biaya admin 5 %, dipotong dari bagian penjual (`orders.admin_fee`).
- **Pembeli**: biaya layanan 5 %, ditambahkan ke tagihan (`orders.buyer_fee`; ikut di `orders.total` dan nominal QRIS).
- Ongkir tidak kena biaya apa pun.

```
pembeli bayar  = subtotal + ongkir + biaya layanan     contoh: 25.000 + 6.000 + 1.250 = 32.250
penjual terima = subtotal − biaya admin                        25.000 − 1.250 = 23.750
LetCycle       = biaya admin + biaya layanan                   1.250 + 1.250 = 2.500
```

Untuk setiap pesanan: **diterima penjual + biaya admin + biaya layanan + ongkir = total bayar pembeli**. Keduanya menjadi
pendapatan hanya saat pesanan selesai. Pesanan sebelum fitur ini: biaya 0 dan total tidak berubah.

Admin mengubah tarif dan persentase di **Panel Admin → Tarif & biaya** (tercatat di log admin; berlaku untuk pesanan
baru) dan melihat **Panel Admin → Pendapatan** (biaya admin penjual + biaya layanan pembeli, dirinci; ongkir terkumpul ditampilkan terpisah, bukan keuntungan).

**Catatan untuk LetCycle Web (repo web tidak diubah):**
- Halaman Keranjang/Checkout web masih menulis **ongkir flat Rp9.000** (`SHIPPING_PER_SHOP` di `CartPage.js` dan
  `CheckoutPage.js`). Pesanan dari web tetap memakai ongkir dari database, tetapi angka yang dilihat pembeli web sebelum
  memesan bisa berbeda.
- Kartu "Pendapatan bulan ini" di Pesanan Masuk web menjumlahkan subtotal **tanpa** memotong biaya admin; untuk pesanan
  baru angkanya lebih besar dari yang diterima penjual. Halaman Saldo web memakai `seller_balance()` sehingga sudah benar.
- Checkout web belum menampilkan baris **biaya layanan**. Pesanan dari web tetap dikenai biaya layanan oleh database
  (trigger), jadi total yang tampil di daftar pesanan web sudah benar, tetapi ringkasan sebelum memesan lebih kecil.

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
| Diterima → saldo = subtotal → tarik → admin menandai ditransfer | Database + layar lolos. Live: **belum diuji** di HP (migrasi #8 sudah dijalankan) |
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

## 10. Uji akhir (29 Des 2026) — ongkir per kg, biaya admin, notifikasi

Ditulis apa adanya. "Belum diuji" = belum ada bukti dari HP/pesanan sungguhan.

| Skenario | Hasil |
|---|---|
| Push berita di APK: aplikasi terbuka, di latar belakang, ditutup → ketuk membuka berita | **Belum diuji**: belum ada kiriman "Berita baru" tercatat di `push_deliveries`. Notifikasi uji ke HP: tiket Expo ok (receipt belum dicek). HP terdaftar: 1 |
| Push pesanan ke penjual dan tugas ke kurir | **Belum diuji**: belum ada kiriman tercatat sejak `send-push` versi baru |
| Empat contoh ongkir; ongkir checkout = yang tersimpan di pesanan | Database (PGlite) lolos 4/4 + checkout = quote; layar web (ditiru) lolos. Pesanan sungguhan dengan rumus baru: **belum ada** |
| Saldo penjual setelah potongan; saldo pesanan lama tidak berubah | Live: `seller_balance` = hitung ulang (tersedia Rp25.000, tertahan Rp75.000); semua pesanan lama biaya admin 0. Pesanan baru berbiaya admin: **belum ada** |
| Pengguna biasa tidak bisa mengubah tarif, membaca pendapatan, membaca `push_deliveries` | Live: lolos (PATCH 0 baris, `admin_update_fees`/`admin_revenue`/`admin_push_health` → 403, `push_deliveries` 0 baris) |
| Web masih bisa login, checkout, membuka halaman saldo | Login, Marketplace, Pesanan Masuk, Saldo (angka sama dengan `seller_balance`), halaman Checkout terbuka: lolos. **Menekan "Buat Pesanan" di web belum diuji** (akan membuat pesanan sungguhan). Ongkir web masih tertulis Rp9.000 (lihat 4b) |

Uji otomatis: PGlite ongkir per kg 21/21, biaya admin 36/36, push_diagnostics 28/28, helper send-push 6/6; layar web
Fase 2 11/11 dan Fase 3 11/11 (respons ditiru).
