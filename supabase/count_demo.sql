-- =====================================================================================================
-- LetCycle — Hitung isi tiap modul setelah seed_demo.sql (HANYA MEMBACA).
-- Kolom "minimal" = target data demo; "ok" harus true.
-- =====================================================================================================
with u as (select id from auth.users where lower(email) = 'user@letcycle.test'),
counts(modul, jumlah, minimal) as (
    values
    ('Produk aktif (semua toko)',             (select count(*) from public.products where status = 'active'), 13),
    ('Produk demo DEMO-01..08 (toko contoh)', (select count(*) from public.products where sku between 'DEMO-01' and 'DEMO-08'), 8),
    ('Produk toko user@letcycle.test',        (select count(*) from public.products p, u where p.seller_id = u.id), 5),
    ('Produk dengan foto',                    (select count(*) from public.products where sku like 'DEMO-%' and image_path is not null), 13),
    ('Foto demo terunggah di Storage',        (select count(*) from storage.objects where bucket_id = 'product-images' and name like '%/demo/%'), 13),
    ('Kategori produk',                       (select count(*) from public.product_categories), 5),
    ('Jenis sampah aktif',                    (select count(*) from public.waste_categories where is_active), 5),
    ('TPS / bank sampah aktif',               (select count(*) from public.tps_locations where is_active), 5),
    ('Berita terbit',                         (select count(*) from public.news where status = 'published'), 5),
    ('Alamat user@letcycle.test',             (select count(*) from public.addresses a, u where a.user_id = u.id), 2),
    ('Setoran user@letcycle.test',            (select count(*) from public.deposits d, u where d.user_id = u.id), 5),
    ('Pesanan user@letcycle.test (pembeli)',  (select count(*) from public.orders o, u where o.buyer_id = u.id), 5),
    ('Status pesanan berbeda (pembeli)',      (select count(distinct status) from public.orders o, u where o.buyer_id = u.id), 5),
    ('Pesanan masuk toko user@letcycle.test', (select count(*) from public.orders o, u where o.seller_id = u.id), 5),
    ('Wishlist user@letcycle.test',           (select count(*) from public.wishlists w, u where w.user_id = u.id), 5),
    ('Notifikasi user@letcycle.test',         (select count(*) from public.notifications n, u where n.user_id = u.id), 5),
    ('Ulasan oleh user@letcycle.test',        (select count(*) from public.reviews r, u where r.buyer_id = u.id), 2),
    ('Pengiriman (Lacak paket) demo',         (select count(*) from public.shipments where order_code like 'LC-DEMO-%'), 4)
)
select modul, jumlah, minimal, jumlah >= minimal as ok from counts
union all
-- Pesanan demo: total = subtotal + ongkir + biaya layanan; penjual terima = subtotal - biaya admin.
select 'Pesanan demo dengan total sesuai rumus', count(*) filter (where total = subtotal + shipping_fee + buyer_fee), 10,
       count(*) filter (where total = subtotal + shipping_fee + buyer_fee) = count(*) and count(*) >= 10
from public.orders where code like 'LC-DEMO-%'
union all
select 'Pesanan demo dibayar memakai dummy (tidak masuk saldo)', count(*) filter (where payment_environment = 'dummy'), 6,
       count(*) filter (where paid_at is not null and payment_environment is distinct from 'dummy') = 0
from public.orders where code like 'LC-DEMO-%';
