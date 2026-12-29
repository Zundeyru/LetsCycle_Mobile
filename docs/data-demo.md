# Data demo

Mengisi semua modul dengan data contoh supaya aplikasi bisa dinilai tanpa harus membuat data dulu. Aman dijalankan
ulang: data yang sudah ada tidak digandakan.

## Sebelum mulai

1. Semua migrasi sudah dijalankan, **termasuk `20270101000000_show_sold_out_products.sql`** (di
   [setup-pembayaran-pengiriman.md](setup-pembayaran-pengiriman.md) baris #13).
2. Akun `user@letcycle.test` dan `admin@letcycle.test` sudah ada ([akun-demo.md](akun-demo.md)).
3. Satu akun **lain milikmu** untuk penjual contoh (bukan dua akun di atas). Emailnya hanya diketik di SQL Editor
   dan di terminal; jangan di-commit.

## Langkah

1. **Unggah foto produk** (13 file dari `supabase/demo-images/`) ke bucket `product-images`, di folder milik
   masing-masing penjual. Email & kata sandi hanya lewat variabel lingkungan:

   ```powershell
   $env:SEED_SELLER_EMAIL="email-penjual-contoh"
   $env:SEED_SELLER_PASSWORD="kata-sandi-penjual-contoh"
   $env:SEED_USER_PASSWORD="kata-sandi-user@letcycle.test"
   node scripts/demo/upload-images.mjs
   Remove-Item Env:SEED_SELLER_PASSWORD, Env:SEED_USER_PASSWORD
   ```

   Hasilnya 13 baris `✓`. Gagal masuk berarti email/kata sandi salah.

2. **Jalankan seed.** Buka [supabase/seed_demo.sql](../supabase/seed_demo.sql) di Supabase **SQL Editor**, ganti
   `'EMAIL_PENJUAL'` di baris `seller_email` dengan email penjual contoh, lalu **Run**. Bila akun belum ada, SQL
   berhenti dengan pesan yang menjelaskan apa yang kurang, dan tidak ada data yang tersimpan.

3. **Hitung hasilnya.** Jalankan [supabase/count_demo.sql](../supabase/count_demo.sql) (hanya membaca). Semua baris
   harus `ok = true`.

## Isi data demo

| Modul | Isi |
|---|---|
| Toko penjual contoh | "Toko Contoh LetCycle" (bila toko belum bernama), Kota Malang, 8 produk aktif lengkap kategori, harga, stok, berat, ukuran dus, foto |
| Toko user@letcycle.test | 5 produk demo (ditambah produk yang sudah ada) |
| Jenis sampah | Melengkapi menjadi 5 (tambah Logam/kaleng aluminium, Botol kaca) |
| TPS / bank sampah | Melengkapi menjadi 5 (2 lokasi **contoh** di Malang, ditandai "data demo") |
| Berita | 3 berita demo terbit (total minimal 5) |
| user@letcycle.test | 2 alamat, 5 setoran (3 selesai, 1 menunggu, 1 batal), 5 pesanan (Belum bayar, Dibayar, Dikirim, Selesai, Dibatalkan), 5 wishlist, 5 notifikasi, 2 ulasan |
| Pesanan masuk toko user@letcycle.test | 5 pesanan (Perlu diproses, Dikemas, Dikirim, Selesai, Dibatalkan) dari akun penjual contoh |
| Lacak paket | 4 pengiriman Kurir LetCycle (2 dalam perjalanan, 2 diterima) dengan riwayat |

Kode pesanan demo diawali `LC-DEMO-`, SKU produk demo `DEMO-..`, slug berita `demo-..`.

## Aturan yang dijaga

- **Ongkir** dihitung `public.shipping_breakdown`, fungsi yang sama dengan checkout (lewat keranjang sementara; isi
  keranjang asli disimpan lalu dikembalikan). **Biaya admin, biaya layanan, dan total** dihitung trigger tabel
  `orders`. `count_demo.sql` memeriksa `total = subtotal + ongkir + biaya layanan` untuk setiap pesanan demo.
- Pesanan demo yang sudah dibayar memakai `payment_environment = 'dummy'` (label "Simulasi"), jadi **tidak masuk
  saldo** yang bisa ditarik.
- Selama seed, trigger notifikasi/push dimatikan dan dinyalakan lagi di blok yang sama: **tidak ada push** ke HP
  siapa pun dan tidak ada notifikasi untuk pengguna lain. Bila seed gagal di tengah, seluruh perubahan dibatalkan.
- Tidak memakai nama, nomor HP, alamat, atau rekening orang asli: penerima "Penerima Demo", HP `0800 0000 0001`,
  alamat "Jalan Contoh … (data demo)".
- Foto produk ada di bucket `product-images` (bukan tautan luar), di folder `<id-penjual>/demo/`. Sumber & lisensi:
  [supabase/demo-images/SUMBER-DAN-LISENSI.md](../supabase/demo-images/SUMBER-DAN-LISENSI.md).

## Hasil uji

Diuji di PGlite dengan skema lengkap (setup web + semua migrasi): 53 pemeriksaan lolos, termasuk jalan dua kali
tanpa menambah baris, tanpa panggilan push, tanpa notifikasi ke pengguna lain, keranjang asli kembali utuh, trigger
menyala lagi, ongkir sama dengan `shipping_quote`, dan saldo penjual tidak bertambah.

Database live (29 Des 2026, penjual contoh = akun Pengguna 2): 13 foto terunggah dan bisa dibuka publik, seed berjalan
tanpa galat, semua baris `count_demo.sql` `ok = true`, keempat trigger notifikasi/push menyala lagi, tidak ada
kiriman push dan tidak ada notifikasi baru untuk akun lain. Tampilan di aplikasi/HP: **belum diuji**.
