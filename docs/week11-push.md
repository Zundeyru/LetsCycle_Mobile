# Week 11 — Push Notification

Alur lengkap:

```
Aksi (bayar/kirim pesanan, setoran selesai, berita terbit, notifikasi uji)
  → baris baru di tabel notifications  (riwayat in-app, dipakai juga oleh web)
  → trigger notifications_push (pg_net, asinkron setelah transaksi selesai)
  → Edge Function send-push  (service_role HANYA di sini)
  → Expo Push API → FCM / APNs → perangkat
  → ketuk notifikasi → aplikasi membuka layar tujuan (data.url)
```

| Bagian | File |
|---|---|
| Migrasi (preferensi token, pemicu setoran & berita, pengirim push, notifikasi uji) | `supabase/migrations/20261221000000_push_notifications.sql` |
| Edge Function | `supabase/functions/send-push/index.ts` (+ logika murni `core.ts`) |
| Izin, token, registrasi | `src/lib/notifications/push.ts`, `pushRegistration.ts` |
| Channel Android, notifikasi lokal | `src/lib/notifications/localNotifications.ts` |
| Respons ketuk (foreground/background/terminated) | `src/lib/notifications/responses.ts`, `src/components/notifications/NotificationsBridge.tsx` |
| Layar Notifikasi | `src/app/notifications.tsx` (menu Akun → Notifikasi, badge di tab Akun) |
| Pengaturan kategori + "Kirim Notifikasi Uji" | `src/app/settings.tsx` |

## Langkah setup (sekali)

> Langkah 1–2 butuh akun Expo, langkah 3–5 butuh akses project Supabase. Jalankan dari folder proyek.

### 1. Identitas aplikasi & project EAS

`app.json` perlu `android.package` (dan `ios.bundleIdentifier` bila build iOS). **Nilai ini tidak bisa diganti
setelah aplikasi dipasang/rilis**, jadi tentukan sekali (mis. `com.letcycle.mobile`). Lalu:

```bash
npx eas-cli@latest login
npx eas-cli@latest init          # menulis extra.eas.projectId ke app.json
```

### 2. Development build (push tidak jalan di Expo Go Android)

```bash
npx eas-cli@latest build --profile development --platform android
```

Pasang APK hasil build di HP Android fisik, lalu jalankan `npx expo start` dan buka lewat aplikasi dev build.
Untuk Android, EAS akan meminta kredensial FCM (Firebase Cloud Messaging) — ikuti panduan
https://docs.expo.dev/push-notifications/fcm-credentials/ (unggah *service account key* FCM V1 ke EAS).

### 3. Migrasi database

Buka Supabase Dashboard → SQL Editor → tempel isi `supabase/migrations/20261221000000_push_notifications.sql` → Run.
(Aman dijalankan ulang.)

### 4. Secret pemanggil Edge Function (Vault)

Di SQL Editor (ganti `<STRING-ACAK>` dengan string acak panjang, mis. hasil `openssl rand -hex 32`):

```sql
select vault.create_secret('https://plnajhhocslogobtsext.supabase.co/functions/v1/send-push', 'send_push_url');
select vault.create_secret('<STRING-ACAK>', 'send_push_secret');
```

### 5. Deploy Edge Function

```bash
npx supabase login
npx supabase link --project-ref plnajhhocslogobtsext
npx supabase secrets set SEND_PUSH_SECRET=<STRING-ACAK yang sama>
npx supabase functions deploy send-push --no-verify-jwt
```

`--no-verify-jwt` karena pemanggilnya trigger database (bukan user); keamanannya dari header
`x-send-push-secret` yang dicek dengan perbandingan waktu-konstan. `SUPABASE_SERVICE_ROLE_KEY` disediakan
otomatis oleh Supabase di dalam function dan **tidak pernah** ada di aplikasi.
(Opsional) bila "Enhanced push security" Expo aktif: `npx supabase secrets set EXPO_ACCESS_TOKEN=<token>`.

## Demo Week 11

1. Buka dev build → login → muncul penjelasan **"Aktifkan notifikasi?"** → *Izinkan Notifikasi* → dialog sistem → Izinkan.
2. Akun → Pengaturan: tertulis *"Perangkat ini terdaftar untuk push notification."* (token tersimpan di `push_tokens`).
3. Tekan **Kirim Notifikasi Uji** → dalam beberapa detik muncul push (juga sebagai banner bila aplikasi sedang dibuka).
4. Ketuk notifikasi → aplikasi membuka layar **Notifikasi**. Uji juga saat aplikasi di background dan setelah ditutup paksa.
5. Alur nyata: pembeli membayar pesanan → penjual menerima *"Pesanan baru perlu diproses"*; penjual input resi →
   pembeli menerima *"Pesanan dikirim"*; ketuk → **detail pesanan** itu. Setoran ditandai selesai → *"Setoran 3 kg
   Plastik PET selesai, estimasi Rp12.000."* → ketuk → tab Setoran.
6. Logout → token perangkat dihapus dari `push_tokens` (tidak menerima push akun tadi lagi).
7. Pengaturan → matikan kategori *Berita* → berita yang terbit setelahnya tidak dikirim ke perangkat ini.

Uji manual tanpa aplikasi (setelah langkah 3–5), dengan `curl` ke Expo Push API memakai token dari tabel `push_tokens`:

```bash
curl -H "Content-Type: application/json" -X POST https://exp.host/--/api/v2/push/send \
  -d '{"to":"ExponentPushToken[xxxx]","title":"Uji","body":"Halo dari curl","channelId":"pesanan","data":{"url":"/notifications"}}'
```

## Catatan desain

- **Riwayat dulu, push kemudian:** setiap push berasal dari baris `notifications`, jadi riwayat in-app selalu ada walau
  push gagal/izin ditolak. Kegagalan push (secret belum ada, jaringan) tidak pernah menggagalkan transaksi pesanan/setoran.
- **Notifikasi dari web** (fungsi `notify()` milik web) ikut terkirim sebagai push tanpa mengubah fungsi web: Edge Function
  memetakan link web (`/Seller/pesanan-masuk.html`, `/Account/pesanan.html`, …) + kode `LC-…` ke layar mobile
  (`/orders/<id>`, `/shop/orders`, …) lalu menyimpannya ke `notifications.data`.
- **Kategori per perangkat** (`push_tokens.prefs`) disinkronkan dari Pengaturan; Edge Function hanya mengirim ke perangkat
  yang mengaktifkan kategori itu. Pengingat titik setor (geofence) adalah notifikasi **lokal**, tidak lewat server.
- **Belum login saat mengetuk:** aplikasi membuka tujuan → route guard membawa ke login dengan `returnTo` → setelah masuk
  langsung ke tujuan.
- **Token mati** (`DeviceNotRegistered`) dihapus otomatis dari `push_tokens`.
- Web tidak mendukung push Expo; di web layar Notifikasi tetap berfungsi sebagai riwayat.
