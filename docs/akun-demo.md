# Akun demo

Akun untuk penilai dan uji coba. Kata sandinya **sengaja publik** dan hanya dipakai untuk akun demo.

| Peran | Email | Kata sandi | Isi data |
|---|---|---|---|
| Admin | `admin@letcycle.test` | `11223344` | Panel Admin |
| Pengguna | `user@letcycle.test` | `iqbal2018` | Pembeli + penjual (Toko Saya) |
| Pengguna 2 | `iqbal@gmail.com` | `iqbal2018` | Pembeli kedua (untuk uji pesanan antar akun) |

Masuk lewat halaman **Masuk** dengan mengetik email dan kata sandi dari tabel di atas.

## Cek di Supabase

Jalankan [supabase/check_demo_accounts.sql](../supabase/check_demo_accounts.sql) di **SQL Editor**. File ini hanya
membaca dan tidak memuat kata sandi. Setiap baris harus `ok = true`.

Hasil cek terakhir (29 Des 2026, login lewat API): ketiga akun bisa masuk, email terkonfirmasi, status `active`,
role admin/user benar.

## Bila ada yang kurang (Supabase Dashboard)

| Masalah | Langkah |
|---|---|
| Akun belum ada | **Authentication → Users → Add user → Create new user**. Isi email & kata sandi dari tabel di atas, centang **Auto Confirm User**. |
| Email belum terkonfirmasi | **Authentication → Users** → pilih akun → menu **⋯** → **Confirm email**. |
| Diblokir (banned) | **Authentication → Users** → pilih akun → **Unban user**. |
| Ditangguhkan (`status` bukan `active`) | Masuk sebagai admin → **Panel Admin → Pengguna** → aktifkan; atau **Table Editor → profiles** → ubah `status` menjadi `active`. |
| Lupa kata sandi akun demo | **Authentication → Users** → pilih akun → **Send password recovery**, atau hapus lalu buat ulang akun (data miliknya ikut hilang). |
| Role admin salah | Dashboard tidak bisa mengubah `app_metadata`. Jalankan SQL di bawah (mengubah 1 akun), lalu **keluar dan masuk lagi** di aplikasi supaya token baru membawa role baru. |

SQL perbaikan role (mengubah data, jalankan hanya bila cek menunjukkan `role_benar = false`):

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
where lower(email) = 'admin@letcycle.test';
```

Kata sandi tidak pernah ditulis ke file SQL.

## Catatan

- `iqbal@gmail.com` memakai domain Gmail sungguhan. Bila alamat ini bukan milikmu, email dari Supabase (mis. lupa kata
  sandi) bisa terkirim ke orang lain. Lebih aman memakai domain `.test` (mis. `user2@letcycle.test`).
- Jangan memakai kata sandi akun demo untuk akun sungguhan.
