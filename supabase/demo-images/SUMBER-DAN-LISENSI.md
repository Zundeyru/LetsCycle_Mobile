# Gambar produk demo — sumber & lisensi

13 gambar di folder ini **dibuat sendiri** untuk data demo LetCycle dengan
[scripts/demo/generate-images.mjs](../../scripts/demo/generate-images.mjs) (HTML + CSS dirender Chrome headless).
Tidak ada foto atau gambar pihak ketiga yang dipakai.

| Bagian | Sumber | Lisensi |
|---|---|---|
| Gambar produk (latar, lingkaran, komposisi) | Dibuat untuk proyek ini | **CC0 1.0** (domain publik) |
| Ikon di dalam gambar (`shopping`, `tire`, `hand-wash`, `recycle`, dst.) | [Material Design Icons](https://pictogrammers.com/library/mdi/) oleh Pictogrammers, lewat `@expo/vector-icons` | **Apache License 2.0** |

Daftar file dan ikonnya ada di [scripts/demo/products.mjs](../../scripts/demo/products.mjs).

Catatan: foto stok bebas lisensi (CC0) sempat dicari di Openverse dan Wikimedia Commons, tetapi hasilnya tidak cocok
untuk produk-produk ini, jadi dipakai ilustrasi buatan sendiri. Untuk mengganti dengan foto asli, simpan file baru
dengan **nama yang sama** di folder ini, catat sumber & lisensinya di tabel di atas, lalu jalankan ulang
`node scripts/demo/upload-images.mjs` (file lama di Storage tertimpa).
