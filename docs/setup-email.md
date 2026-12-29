# Setup email konfirmasi (Fase 1)

Pendaftaran di mobile memakai **kode di email** yang diketik di aplikasi. Tautan di email tetap ada sebagai
cadangan (dan dipakai pendaftaran web). Tautan mobile membuka aplikasi lewat deep link `letcycle://welcome`,
bukan `http://127.0.0.1:3000` lagi.

Tautan dashboard di bawah langsung ke proyek LetCycle (`plnajhhocslogobtsext`). Dokumentasi Supabase merujuk
halaman-halaman ini lewat tautan, bukan nama menu, jadi tautannya yang dipakai sebagai patokan.

## 1. Redirect URLs (wajib)

Buka **URL Configuration**: <https://supabase.com/dashboard/project/plnajhhocslogobtsext/auth/url-configuration>

- **Site URL**: biarkan alamat web LetCycle (dipakai web; juga cadangan bila redirect tidak diizinkan).
  Bila masih `http://127.0.0.1:3000` / `http://localhost:3000`, ganti ke alamat web produksi.
- **Redirect URLs** → *Add URL*, tambahkan:

| URL | Untuk |
|---|---|
| `letcycle://**` | development build, APK preview & production (skema `letcycle` di `app.json`) |
| `exp://**` | pengembangan dengan **Expo Go** (alamatnya `exp://<ip>:8081/--/welcome`) |

Kalau alamat aplikasi tidak ada di daftar ini, Supabase memakai Site URL, dan tautan di HP akan gagal dibuka.
Untuk rilis, Supabase menyarankan alamat persis; `letcycle://welcome` cukup bila tidak memakai `**`.

## 2. Template email "Confirm sign up"

Buka **Email Templates → Confirm sign up**:
<https://supabase.com/dashboard/project/plnajhhocslogobtsext/auth/templates/confirm-sign-up>

1. **Subject**: `Kode konfirmasi akun LetCycle`
2. **Body**: tempel seluruh isi `supabase/templates/confirm-signup.html`.
3. Simpan.

Template memakai `{{ .Token }}` (kode, cara utama) **dan** `{{ .ConfirmationURL }}` (tombol cadangan). Jangan hapus
`{{ .ConfirmationURL }}`: pendaftaran di web bergantung pada tautan itu.

> **Penting — paket Free:** menurut dokumentasi Supabase, proyek Free yang dibuat **sejak 3 Juni 2026** tidak bisa
> mengubah template selama memakai layanan email bawaan. Template bawaan hanya berisi tautan (tanpa kode), sehingga
> **kode di aplikasi baru berfungsi setelah template di atas terpasang**. Pasang SMTP sendiri dulu (bagian 3), atau
> pakai Send Email hook / paket berbayar. Selama template belum terpasang, tombol tautan di email tetap berfungsi
> dan membuka aplikasi (bila Redirect URLs sudah diisi).

## 3. SMTP sendiri

Buka **SMTP Settings**: <https://supabase.com/dashboard/project/plnajhhocslogobtsext/auth/smtp>

Aktifkan *custom SMTP*, lalu isi dari penyedia email (mis. Resend, Brevo, Mailgun, SendGrid, atau SMTP domainmu):

| Isian | Contoh |
|---|---|
| Host | `smtp.resend.com` (sesuai penyedia) |
| Port | `465` (SSL) atau `587` (STARTTLS), sesuai penyedia |
| Username / Password | kredensial SMTP dari penyedia (simpan hanya di dashboard, jangan di repo) |
| Sender email | alamat pengirim dari domain yang sudah diverifikasi di penyedia, mis. `no-reply@domainmu` |
| Sender name | `LetCycle` |

Batas pengiriman: layanan email bawaan Supabase hanya **2 email per jam** (sama di semua paket). Setelah SMTP
sendiri aktif lewat dashboard, batasnya menjadi **30 email per jam** (bisa diubah di pengaturan rate limit).
Di aplikasi, tombol "Kirim ulang kode" punya jeda 60 detik dan menampilkan pesan bila batas tercapai.

## 4. Konfirmasi email & masa berlaku kode

- **Confirm email** harus aktif di halaman Auth Providers (bawaan aktif untuk proyek hosted):
  <https://supabase.com/dashboard/project/plnajhhocslogobtsext/auth/providers> → Email.
- **Email OTP expiration** (di pengaturan provider Email yang sama): bawaan 1 jam. Mengubahnya juga mengubah masa
  berlaku tautan email.
- Panjang kode: Supabase mengirim kode **6 digit**. Aplikasi memakai 6 kotak; bila proyekmu memakai panjang lain,
  isi `EXPO_PUBLIC_EMAIL_OTP_LENGTH` di `.env.development` / `.env.production` (6–10). Kode yang ditempel dengan
  panjang 6–10 tetap diterima.

## 5. Cara mengetes

1. Daftar akun baru di HP → muncul layar **Masukkan kode konfirmasi** (bukan "Cek email kamu").
2. Buka email → ketik atau tempel kode → kode otomatis dikirim saat lengkap → layar **Selamat datang**.
3. Uji tambahan:
   - kode salah → "Kode salah atau sudah kedaluwarsa…";
   - "Kirim ulang kode" sebelum 60 detik tidak bisa ditekan; setelahnya kode baru dikirim;
   - mode pesawat → "Kamu sedang offline…";
   - login dengan akun yang belum dikonfirmasi → langsung ke layar kode, kode baru dikirim;
   - tekan tombol **Konfirmasi akun** di email (cadangan) → aplikasi terbuka → Selamat datang;
   - tekan tautan yang sama sekali lagi → "Tautan konfirmasi sudah kedaluwarsa atau sudah dipakai…" → halaman masuk.
4. Layar Selamat datang hanya muncul sekali per akun; setelah memilih salah satu kartu atau "Ke Beranda", tidak muncul lagi.
