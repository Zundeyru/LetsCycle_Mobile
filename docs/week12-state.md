# Week 12 — State Management & App Lifecycle

Dokumen ini menjelaskan **di mana setiap state disimpan** di LetCycle Mobile, cakupannya
(lokal / global / server), dan alasannya.

## 1. Pilihan alat

| Kebutuhan | Alat | Alasan |
|---|---|---|
| Sesi login + profil user | **Context API** (`src/context/AuthContext.tsx`) | Diminta tetap Context. Berubah jarang (login, logout, edit profil), dibaca hampir semua layar. Sesi aslinya disimpan supabase-js di **SecureStore** (terenkripsi), bukan di state biasa. |
| State UI lintas layar + data yang dipersist | **Zustand** (`src/store/appStore.ts`) | (1) Komponen berlangganan *potongan* state (`useAppStore((s) => s.cartCount)`), jadi hanya yang memakai potongan itu yang render ulang — Context akan me-render ulang semua konsumennya. (2) Middleware `persist` + AsyncStorage sudah menangani simpan & hydration. (3) Bisa dibaca/diubah di luar komponen (`useAppStore.getState()`), mis. saat logout atau di efek notifikasi. Ukurannya kecil (±1 KB), tanpa Provider. |
| Data server (produk, pesanan, setoran, TPS) | State lokal per layar lewat hook (`useQuery`, `useProducts`, `useDeposits`) | Sumber kebenarannya database Supabase (RLS). Disimpan dekat layar yang memakainya; diambil ulang saat layar fokus / kembali dari background. |

> Catatan desain: prompt awal menyebut "mode Pembeli/Penjual" di store global. Atas keputusan pemilik
> proyek, **mode itu tidak ada** (model seperti Shopee): satu akun selalu bisa belanja, dan menjual =
> mengelola toko lewat menu **Toko Saya**. Status toko dibaca dari profil (`user.shopActive`).

## 2. Daftar state

| State | Cakupan | Tempat | Dipersist? | Alasan |
|---|---|---|---|---|
| Sesi (access + refresh token JWT) | Global | supabase-js → `secureSessionStorage` (SecureStore, dipotong per 1.800 karakter) | Ya, **terenkripsi** | Rahasia: tidak boleh di AsyncStorage. Di web memakai bawaan supabase-js (localStorage browser). |
| `user` (profil: nama, username, avatar, role, toko) | Global | `AuthContext` | Tidak (dimuat dari DB saat app dibuka) | Data milik server; edit profil memanggil `updateUser()` sehingga **Beranda (header "Hi, …"), Akun, dan Toko Saya ("Pemilik: …") langsung berubah**. |
| `sessionMessage` (alasan dikeluarkan) | Global | `AuthContext` | Tidak | Hanya untuk layar login berikutnya. |
| `cartCount` (badge keranjang) | Global | Zustand | Tidak | Selalu diambil ulang dari server (layar fokus, kembali dari background, setelah tambah/hapus). Di-reset saat logout. |
| `unreadCount` (notifikasi belum dibaca) | Global | Zustand | Tidak | Diisi pada Fase 8 (Week 11). Di-reset saat logout. |
| `preferences` (pengingat geofence on/off, radius, notifikasi per kategori, tampilan Marketplace grid/daftar) | Global | Zustand → AsyncStorage | Ya | Preferensi perangkat, bukan rahasia; dipakai `useGeofence` dan Marketplace. |
| `depositDrafts[userId]` (kategori, berat, TPS, catatan) | Global (per akun) | Zustand → AsyncStorage | Ya | Draf form Setoran bertahan walau aplikasi ditutup paksa. Disimpan per akun agar tidak tercampur bila HP dipakai bergantian. Foto bukti tidak ikut (berkas sementara). |
| `productDrafts[userId]` (form Tambah Produk) | Global (per akun) | Zustand → AsyncStorage | Ya | Sama seperti di atas; foto perlu dipilih lagi. |
| `marketplaceFilter` (kata kunci + kategori) | Global | Zustand → AsyncStorage | Ya | Filter terakhir dipulihkan saat Marketplace dibuka lagi. |
| Isi form (teks yang sedang diketik) | Lokal | `useState` di layar | Lewat draf | Diketik cepat → state lokal; disalin ke store dengan `useDraftAutosave`. |
| Daftar produk / pesanan / setoran / TPS | Lokal | Hook data (Week 9: `useEffect` + `AbortController`) | Tidak | Data server; selalu segar dari Supabase. |
| Posisi GPS, status izin, geofence | Lokal | `useUserLocation`, `useGeofence` | Tidak | Hanya relevan saat layar Beranda/Lokasi terbuka. |

## 3. Persistence & hydration

- `src/store/appStore.ts` memakai `persist(..., { storage: createJSONStorage(() => AsyncStorage), partialize })`.
  `partialize` memastikan **hanya** preferensi, draf, dan filter yang ditulis; angka badge tidak.
- Saat aplikasi dibuka, `src/app/_layout.tsx` menampilkan loading **"Memulihkan preferensi & draf..."**
  sampai `hydrated === true` (diset di `onRehydrateStorage`) **dan** sesi selesai dipulihkan.
- `merge` menggabungkan data lama dengan nilai bawaan, jadi menambah preferensi baru tidak merusak data lama.
- Pengaturan → "Hapus Draf & Reset Preferensi" mengosongkan data ini (sesi login tidak ikut terhapus).

## 4. App lifecycle (`AppState`)

| Hook | Isi |
|---|---|
| `useAppState()` | `AppState.addEventListener('change', …)` + cleanup `subscription.remove()`. |
| `useDraftAutosave(value, save)` | Simpan draf 600 ms setelah berhenti mengetik, **langsung saat app ke background**, dan saat layar ditutup. |
| `useRefreshOnForeground(refresh)` | Bila app kembali `active` setelah ≥ 60 detik di background → muat ulang data. Dipakai Setoran, Pesanan Saya, Pesanan Masuk, detail pesanan, Keranjang, badge keranjang (dan Notifikasi di Fase 8). |
| `useUserLocation()` | `watchPositionAsync` hanya hidup bila layar fokus **dan** app aktif; dihentikan saat blur/background, dilanjutkan saat kembali. |
| `src/lib/supabase/client.ts` | Listener AppState tingkat modul: `startAutoRefresh()` saat aktif, `stopAutoRefresh()` saat background (pola resmi Supabase untuk React Native). |

## 5. Cara membuktikan (demo)

1. **Global state:** Akun → Edit Profil → ubah nama → Simpan. Buka Beranda (header "Hi, <nama baru>"),
   Akun (nama di kartu profil), dan Toko Saya ("Pemilik: <nama baru>") — semua berubah tanpa reload.
2. **Persistence:** isi form Setoran (berat + catatan) atau Tambah Produk → tutup paksa aplikasi dari
   recent apps → buka lagi → muncul "Draf terakhir dipulihkan." dengan isian yang sama.
   Ubah filter Marketplace / Pengaturan → buka ulang aplikasi → tetap sama.
3. **Lifecycle:** buka tab Setoran → pindah ke aplikasi lain > 60 detik (ubah data dari web bila perlu) →
   kembali: daftar setoran termuat ulang. Di layar Lokasi, ikon GPS Android mati saat aplikasi di
   background dan menyala lagi saat kembali.
