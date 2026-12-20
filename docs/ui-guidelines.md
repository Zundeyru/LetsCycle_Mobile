# Panduan UI LetCycle Mobile (Week 14)

Satu sumber gaya: **`src/constants/theme.ts`**. Layar dan komponen memakai token di sana, bukan warna/angka yang
ditulis langsung. Nilainya disamakan dengan LetCycle Web.

## 1. Token

**Warna** (`Colors`)

| Token | Nilai | Dipakai untuk |
|---|---|---|
| `primary` | `#3A7D44` | tombol utama, tautan, ikon aktif |
| `primaryDark` | `#2F6A38` | teks/ikon aktif di latar terang, label tab aktif |
| `teal` | `#174A4A` | header gradien (awal), judul, toast |
| `primarySoft` | `#E8F0E2` | kotak ikon, placeholder gambar, skeleton |
| `accent` | `#A7C957` | titik notifikasi, aksen |
| `background` | `#F5F7F2` | latar layar |
| `surface` | `#FFFFFF` | kartu |
| `text` / `textSecondary` / `textMuted` | `#263238` / `#5B6661` / `#6B7470` | isi / keterangan / teks redup |
| `border` | `#E1E8DC` | garis kartu & pemisah |
| `onDarkMuted` | `#C9DDD4` | teks lembut di atas latar gelap |

**Nada status** (`Tone`, pasangan latar/teks): `success` `#E1F0DC/#1F5A2B` · `process` `#DFEFF3/#0F4F5C` ·
`warning` `#FFEFCF/#7A4B00` · `danger` `#F6E2DE/#8A2B1E` · `draft` `#ECEFEA/#4A5550`.

| Status | Nada |
|---|---|
| Setoran selesai · pesanan selesai · produk aktif | success |
| Pesanan dibayar / dikemas / dikirim | process |
| Menunggu ditimbang · belum bayar · stok habis | warning |
| Dibatalkan (setoran) · retur diajukan · diturunkan admin | danger |
| Draf · pesanan batal / dikembalikan · nonaktif | draft |

**Tipografi** (`FontSize`, font Poppins): `caption` 12 (minimum keterangan) · `small` 13 · `body` 14 · `title` 16 ·
`heading` 19 · `display` 24 · `hero` 29. Judul besar layar memakai Playfair Display.

**Jarak** (`Spacing`): 4 · 8 · 12 · 16 · 20 (`lgPlus`) · 24 · 32 (+ 40 antarbagian layar lebar).
**Radius** (`Radius`): 8 · 12 · 16 · 20 · 22 · pill. **Bayangan** (`Shadow.sm`, `Shadow.md`): iOS/web memakai
`shadow*`, Android memakai `elevation`.

Pengecualian yang disengaja: palet warna **kategori sampah** (`components/waste/wasteCategoryVisuals.ts`) adalah
data visual per kategori, bukan warna UI; beberapa radius spesifik desain Beranda (13 untuk gambar berita, 14 untuk
tombol lonceng) dan titik indikator kecil dibiarkan.

Audit Week 14: 318 `fontSize`, 51 jarak, 12 radius, dan 34 warna hex langsung di 74 file diganti token;
teks 9–11 px dinaikkan ke minimum 12 px. Sisa hex di `src/app` + `src/components` (di luar palet kategori): **0**.

## 2. Komponen bersama (`src/components/common/`)

| Komponen | Kapan dipakai |
|---|---|
| `Button` | Aksi. Varian `primary` (aksi utama, 1 per layar), `secondary` (alternatif), `danger` (hapus/batal), `ghost` (tautan). Ukuran `lg` (aksi utama layar) / `md` (di dalam kartu). Selalu memakai `loading` selama proses → otomatis nonaktif (cegah klik ganda). |
| `IconButton` | Tombol berisi ikon saja. Area sentuh 44×44, `accessibilityLabel` wajib. |
| `Card` | Wadah konten putih, border `#E1E8DC`. |
| `Input` | Kolom isian dengan label, `error`, tombol lihat sandi. Menerima `ref` untuk pindah fokus (`returnKeyType="next"`). |
| `StatusChip` | Status apa pun; pilih `tone`, bukan warna. `OrderStatusBadge` & `DepositStatusChip` memakainya. |
| `ScreenHeader` | Header layar stack: tombol kembali 44 px + judul. |
| `EmptyState` | Daftar kosong: ikon + judul + pesan + aksi (mis. "Tambah Produk"). |
| `ErrorState` / `StateView` | Gagal memuat: pesan ramah (dari `classifyError`) + "Coba lagi". Tanpa detail teknis. |
| `Skeleton` | Penanda memuat. Semua blok berbagi **satu** animasi (lebih hemat CPU, lihat performance.md). |
| `KeyboardAware` | Pembungkus setiap form agar input & tombol simpan tidak tertutup keyboard (`behavior="padding"` di iOS dan Android, sesuai panduan Expo untuk Android edge-to-edge). |
| `ToastHost` + `toast.success/info/error()` | Konfirmasi singkat setelah aksi berhasil (setoran dicatat, profil disimpan, produk ke keranjang) atau info ringan (produk sudah tidak tersedia). |
| `OfflineBanner` | Otomatis di root layout saat perangkat offline. |
| Konfirmasi | `confirmAction()` di `src/lib/ui/dialogs.ts` (Alert di HP, `confirm` di web) untuk aksi yang tidak bisa dibatalkan. |

## 3. Keadaan layar (UI states)

Setiap layar yang memuat data punya 4 keadaan: **memuat** (skeleton / indikator), **kosong** (`EmptyState`),
**gagal** (`ErrorState` + Coba lagi), **berhasil** (konten; aksi sukses → toast). Di Beranda tiap bagian punya
keadaannya sendiri dan tampil begitu datanya datang — satu bagian lambat/gagal tidak menahan bagian lain.

## 4. Teks & format

- Bahasa Indonesia baku, sapaan "kamu", kalimat pendek.
- Rupiah: `formatRupiah()` → `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`.
- Tanggal: `toLocaleDateString('id-ID', …)` → "18 Des 2026". Berat: `formatKg()` → "2,5 kg".
- Ikon: satu keluarga (MaterialCommunityIcons), gaya garis, 20–24 px.

## 5. Responsif & aksesibilitas

- `useResponsive()`: `compact` < 360 dp, `regular` 360–599, `tablet` ≥ 600 (web lebar ≥ 1024 memakai sidebar).
  `contentMaxWidth` 520 / 720 / 1120, `horizontalPadding` 12 / 16 / 24, `gridColumns` 2 / 3 / 4,
  `bottomInset` = tinggi tab bar + safe area bawah.
- Grid Marketplace, Wishlist, Produk Saya: 2 kolom HP, 3 kolom tablet.
- Teks sistem diperbesar: label sempit (tab bar, chip, badge, menu cepat) memakai `maxFontSizeMultiplier`
  (`MAX_FONT_SCALE.tight` = 1,3; label tombol 1,4); teks isi tetap mengikuti pengaturan HP.
- Area sentuh minimal 44×44; setiap tombol ikon punya `accessibilityLabel`; tab memakai `accessibilityRole="tab"`.
- Tombol back Android menutup modal/bottom sheet lebih dulu (`onRequestClose` pada setiap `Modal`).
- Orientasi dikunci `portrait` (`app.json`).

## 6. Sebelum / sesudah

**Beranda** — sebelum (landing page, Fase 10) vs sesudah (dasbor personal + token Week 14):

| Sebelum | Sesudah |
|---|---|
| ![Beranda sebelum](images/perf-beranda-diukur.png) | ![Beranda sesudah](images/ui-beranda-sesudah.png) |

**Marketplace & Setoran** (sesudah, HP 430×932). Tangkapan "sebelum" untuk dua layar ini tidak dibuat; perubahannya:
chip kategori & status memakai `StatusChip`/token, teks keterangan naik ke ≥ 12 px, tombol Wishlist di header,
riwayat setoran memakai pagination dan chip status "Menunggu ditimbang".

| Marketplace | Setoran |
|---|---|
| ![Marketplace](images/ui-marketplace-sesudah.png) | ![Setoran](images/ui-setoran-sesudah.png) |

**Tiga ukuran layar** (Beranda): HP kecil 360×640 · HP besar 430×932 · tablet 800×1280 — dan Produk Saya di tablet
(grid 3 kolom, lebar konten dibatasi 720 dp).

| HP kecil | HP besar | Tablet | Produk Saya (tablet) |
|---|---|---|---|
| ![](images/ui-beranda-360.png) | ![](images/ui-beranda-sesudah.png) | ![](images/ui-beranda-tablet.png) | ![](images/ui-produk-saya-tablet.png) |

Pemeriksaan otomatis 5 layar × 3 ukuran: tidak ada teks yang meluber keluar layar (kecuali baris chip kategori
Marketplace yang memang bisa digeser horizontal). Dua masalah yang ditemukan di 360 dp — estimasi "Rp 5.2…" terpotong
dan label tab "Marketpla…" — sudah diperbaiki.
