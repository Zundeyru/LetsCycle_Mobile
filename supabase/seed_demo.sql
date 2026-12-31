-- =====================================================================================================
-- LetCycle — DATA DEMO (aman dijalankan ulang). Jalankan di Supabase SQL Editor SETELAH semua migrasi
-- (termasuk 20270101000000_show_sold_out_products.sql).
--
-- SEBELUM MENJALANKAN: ganti 'EMAIL_PENJUAL' di baris "seller_email" tepat di bawah ini dengan email akun
-- penjual contoh milikmu (akun yang SUDAH ada, bukan user@letcycle.test / admin@letcycle.test).
-- Ganti hanya di SQL Editor; JANGAN commit nilainya ke Git.
--
-- Urutan yang disarankan:
--   1. node scripts/demo/upload-images.mjs   (unggah foto produk ke bucket product-images, lihat README bagian Akun dan data demo)
--   2. jalankan file ini
--   3. jalankan supabase/count_demo.sql untuk menghitung isi tiap modul
--
-- Yang dibuat (hanya bila belum ada; dikenali lewat SKU 'DEMO-..', kode pesanan 'LC-DEMO-..', slug 'demo-..', dst.):
--   * toko penjual contoh + 8 produk aktif; 5 produk di toko user@letcycle.test
--   * 5 jenis sampah, 5 TPS/bank sampah, 5 berita terbit (melengkapi yang sudah ada)
--   * user@letcycle.test: 2 alamat, 5 setoran, 5 pesanan (status berbeda), 5 wishlist, 5 notifikasi, 2 ulasan
--   * 5 pesanan masuk di toko user@letcycle.test (pembeli: akun penjual contoh)
-- Ongkir dihitung public.shipping_breakdown (rumus yang sama dengan checkout); biaya admin, biaya layanan, dan total
-- dihitung trigger orders. Pesanan demo yang sudah dibayar memakai payment_environment = 'dummy' (label "Simulasi"),
-- sehingga TIDAK masuk saldo yang bisa ditarik.
-- Selama seed, trigger notifikasi/push dimatikan lalu dinyalakan lagi di blok yang sama (bila gagal, semua dibatalkan):
-- tidak ada push ke HP siapa pun dan tidak ada notifikasi ke pengguna lain. Tidak memakai nama/HP/alamat orang asli.
-- =====================================================================================================
do $seed$
declare
    seller_email constant text := 'EMAIL_PENJUAL';   -- <<< GANTI DI SQL EDITOR (jangan commit)

    v_user    uuid;
    v_seller  uuid;
    v_admin   uuid;
    v_addr_u1 bigint;
    v_addr_u2 bigint;
    v_addr_s  bigint;
    v_city    public.cities;
    v_order   public.orders;
    v_ship    public.shipments;
    b         record;
    spec      record;
    item      text;
    v_qty     int;
    v_sku     text;
    v_owner   uuid;
    v_buyer   uuid;
    v_addr    bigint;
    v_id      bigint;
    v_dep     uuid;
    v_when    timestamptz;
    v_order_ids bigint[] := '{}';
begin
    -- 0. Akun --------------------------------------------------------------------------------------------
    if seller_email = 'EMAIL_PENJUAL' or position('@' in seller_email) = 0 then
        raise exception 'Isi dulu email akun penjual contoh di baris seller_email (paling atas file), lalu jalankan lagi.';
    end if;
    select id into v_user from auth.users where lower(email) = 'user@letcycle.test';
    if v_user is null then
        raise exception 'Akun user@letcycle.test belum ada. Buat dulu (lihat README bagian Akun dan data demo), lalu jalankan lagi.';
    end if;
    select id into v_seller from auth.users where lower(email) = lower(btrim(seller_email));
    if v_seller is null then
        raise exception 'Akun penjual contoh "%" belum ada. Buat/daftarkan akunnya dulu, lalu jalankan lagi.', seller_email;
    end if;
    if v_seller = v_user or lower(btrim(seller_email)) = 'admin@letcycle.test' then
        raise exception 'Akun penjual contoh harus akun lain (bukan user@letcycle.test atau admin@letcycle.test).';
    end if;
    if not exists (select 1 from public.profiles where id = v_user) or not exists (select 1 from public.profiles where id = v_seller) then
        raise exception 'Profil akun belum terbentuk. Masuk sekali ke aplikasi dengan akun tersebut, lalu jalankan lagi.';
    end if;
    select id into v_admin from auth.users where lower(email) = 'admin@letcycle.test';

    -- Matikan sementara trigger yang membuat notifikasi / mengirim push.
    alter table public.notifications disable trigger notifications_push;
    alter table public.news disable trigger news_notify_published;
    alter table public.orders disable trigger orders_notify;
    alter table public.deposits disable trigger deposits_notify_completed;

    -- 1. Jenis sampah (total minimal 5) --------------------------------------------------------------------
    insert into public.waste_categories (name, price_per_kg, description) values
        ('Plastik PET (botol)', 4000, 'Botol minum bening, sudah dibilas dan diremukkan.'),
        ('Plastik HDPE (galon, botol sampo)', 3500, 'Wadah plastik tebal berwarna, tutup dilepas.'),
        ('Kertas dan kardus', 2000, 'Kering, tidak berminyak, dilipat rapi.'),
        ('Logam (kaleng aluminium)', 9000, 'Kaleng minuman dibilas dan dipipihkan.'),
        ('Botol kaca', 500, 'Botol/toples kaca utuh, tanpa label bila bisa.')
    on conflict (name) do nothing;

    -- 2. TPS / bank sampah (total minimal 5; data contoh, bukan lokasi resmi) -------------------------------
    insert into public.tps_locations (name, type, address, city, lat, lng, open_hours, accepted_waste)
    select v.name, v.type, v.address, 'Malang', v.lat, v.lng, v.open_hours, v.accepted_waste
    from (values
        ('Bank Sampah Contoh Sumbersari', 'bank_sampah', 'Jalan Contoh Sumbersari No. 10, Lowokwaru (data demo)', -7.955400, 112.614200,
         'Senin–Sabtu 08.00–15.00', array['Plastik PET', 'Kertas', 'Logam']),
        ('TPS Contoh Blimbing', 'tps', 'Jalan Contoh Blimbing No. 5, Blimbing (data demo)', -7.940900, 112.645100,
         'Setiap hari 06.00–17.00', array['Plastik PET', 'Plastik HDPE', 'Kaca'])
    ) as v(name, type, address, lat, lng, open_hours, accepted_waste)
    where not exists (select 1 from public.tps_locations t where t.name = v.name);

    -- 3. Berita terbit (3 berita demo; bersama berita yang ada, minimal 5) -----------------------------------
    insert into public.news (title, slug, excerpt, content, status, author_id)
    select v.title, v.slug, v.excerpt, v.content, 'published', v_admin
    from (values
        ('Lima Kebiasaan Kecil Mengurangi Sampah Plastik', 'demo-lima-kebiasaan-kurangi-plastik',
         'Mulai dari tas belanja sendiri sampai botol minum isi ulang.',
         'Sampah plastik rumah tangga bisa dikurangi dengan kebiasaan sederhana: membawa tas belanja sendiri, memakai botol minum isi ulang, menolak sedotan sekali pakai, membeli isi ulang, dan memilah plastik bersih untuk disetor ke bank sampah. (Berita contoh untuk demo aplikasi.)'),
        ('Cara Menyetor Sampah ke Bank Sampah Terdekat', 'demo-cara-setor-bank-sampah',
         'Pilah, bersihkan, timbang, lalu catat setoranmu di LetCycle.',
         'Pisahkan sampah menurut jenisnya, bilas wadah yang kotor, lalu bawa ke TPS atau bank sampah terdekat yang tampil di menu Lokasi. Catat setoran di menu Setoran agar estimasi nilainya tercatat. (Berita contoh untuk demo aplikasi.)'),
        ('Produk Daur Ulang Karya UMKM Lokal', 'demo-produk-daur-ulang-umkm',
         'Tas, pot, dan perabot dari bahan bekas kini bisa dibeli di Marketplace.',
         'Banyak pelaku UMKM mengolah bahan bekas menjadi produk bernilai: tas dari kain perca, pot dari ban bekas, hingga bangku dari kayu palet. Dukung mereka lewat Marketplace LetCycle. (Berita contoh untuk demo aplikasi.)')
    ) as v(title, slug, excerpt, content)
    on conflict (slug) do nothing;

    -- 4. Toko penjual contoh & lokasi toko (lokasi dulu: toko aktif wajib punya kota) ------------------
    select * into v_city from public.cities where code = '35.73'; -- Kota Malang
    insert into public.shop_locations (user_id, city_code, lat, lng, address)
    values (v_seller, v_city.code, v_city.lat, v_city.lng, 'Jalan Contoh Toko No. 1 (data demo)')
    on conflict (user_id) do nothing;
    -- Toko user@letcycle.test: lokasi hanya diisi bila belum ada.
    insert into public.shop_locations (user_id, city_code, lat, lng, address)
    values (v_user, v_city.code, v_city.lat, v_city.lng, 'Jalan Contoh Toko No. 2 (data demo)')
    on conflict (user_id) do nothing;
    update public.profiles p
    set shop_name = coalesce(p.shop_name, case when p.id = v_seller then 'Toko Contoh LetCycle' else 'Toko Demo Pengguna' end),
        shop_description = case when btrim(p.shop_description) = '' and p.id = v_seller
                                then 'Toko contoh untuk demo: produk daur ulang buatan tangan.' else p.shop_description end,
        shop_city = coalesce(p.shop_city, c.name),
        shop_active = true
    from public.shop_locations l join public.cities c on c.code = l.city_code
    where l.user_id = p.id and p.id in (v_seller, v_user);

    -- 5. Produk (8 di toko contoh, 5 di toko user@letcycle.test) ----------------------------------------
    for spec in
        select * from (values
            ('seller', 'DEMO-01', 'tas-belanja-kain-perca', 'fashion', 'Tas Belanja Kain Perca', 'Tas belanja lipat dari kain perca sisa konveksi. Kuat menahan hingga 8 kg dan bisa dicuci.', 45000, 20, 250, 30, 25, 3),
            ('seller', 'DEMO-02', 'toples-kaca-daur-ulang', 'rumah', 'Toples Kaca Daur Ulang (isi 3)', 'Tiga toples kaca bekas yang sudah disterilkan, cocok untuk bumbu atau camilan.', 35000, 15, 1200, 25, 20, 15),
            ('seller', 'DEMO-03', 'buku-catatan-kertas-daur-ulang', 'aksesoris', 'Buku Catatan Kertas Daur Ulang', 'Buku catatan A5 berisi 80 lembar kertas daur ulang dengan sampul kardus bekas.', 25000, 40, 300, 22, 16, 2),
            ('seller', 'DEMO-04', 'pot-tanaman-ban-bekas', 'hiasan', 'Pot Tanaman dari Ban Bekas', 'Pot gantung dari ban bekas yang dicat ulang. Diameter 35 cm, cocok untuk tanaman hias.', 60000, 10, 3500, 40, 40, 15),
            ('seller', 'DEMO-05', 'keranjang-anyaman-plastik', 'rumah', 'Keranjang Anyaman Plastik', 'Keranjang serbaguna dari anyaman bungkus plastik bekas. Tahan air dan mudah dibersihkan.', 55000, 12, 600, 35, 25, 20),
            ('seller', 'DEMO-06', 'tempat-pensil-kaleng-bekas', 'aksesoris', 'Tempat Pensil Kaleng Bekas', 'Tempat pensil dari kaleng susu bekas, dibalut kain batik sisa produksi.', 20000, 30, 200, 10, 10, 12),
            ('seller', 'DEMO-07', 'lampu-hias-botol-kaca', 'hiasan', 'Lampu Hias Botol Kaca', 'Lampu tidur dari botol kaca bekas dengan lampu LED hemat energi (baterai).', 75000, 8, 900, 15, 15, 30),
            ('seller', 'DEMO-08', 'tatakan-gelas-kayu-palet', 'furniture', 'Tatakan Gelas Kayu Palet (isi 4)', 'Empat tatakan gelas dari kayu palet bekas, diampelas halus dan dilapisi pernis.', 30000, 25, 400, 12, 12, 6),
            ('user',   'DEMO-11', 'sabun-batang-minyak-jelantah', 'rumah', 'Sabun Batang Minyak Jelantah', 'Sabun cuci serbaguna dari minyak jelantah yang diolah ulang. Bukan untuk kulit.', 15000, 50, 150, 8, 6, 4),
            ('user',   'DEMO-12', 'gelas-dari-botol-kaca', 'rumah', 'Gelas dari Botol Kaca (isi 2)', 'Dua gelas minum dari botol kaca bekas yang dipotong dan diampelas tepinya.', 40000, 20, 700, 20, 12, 12),
            ('user',   'DEMO-13', 'pupuk-kompos-organik', 'rumah', 'Pupuk Kompos Organik 1 kg', 'Kompos dari sampah dapur dan daun kering, sudah matang dan siap pakai.', 12000, 60, 1000, 20, 15, 8),
            ('user',   'DEMO-14', 'bangku-kecil-kayu-palet', 'furniture', 'Bangku Kecil Kayu Palet', 'Bangku kecil tinggi 30 cm dari kayu palet bekas. Kuat untuk dewasa.', 120000, 5, 4000, 40, 30, 30),
            ('user',   'DEMO-15', 'gantungan-kunci-tutup-botol', 'aksesoris', 'Gantungan Kunci Tutup Botol', 'Gantungan kunci dari tutup botol plastik yang dilelehkan dan dicetak ulang.', 10000, 100, 30, 8, 5, 2)
        ) as t(owner, sku, slug, cat, name, description, price, stock, weight, l, w, h)
    loop
        v_owner := case spec.owner when 'seller' then v_seller else v_user end;
        if not exists (select 1 from public.products where seller_id = v_owner and sku = spec.sku) then
            insert into public.products (seller_id, category_id, name, sku, description, price, stock, weight_gram,
                                         length_cm, width_cm, height_cm, status, image_path)
            values (v_owner, (select id from public.product_categories where slug = spec.cat), spec.name, spec.sku,
                    spec.description, spec.price, spec.stock, spec.weight, spec.l, spec.w, spec.h, 'active',
                    v_owner::text || '/demo/' || spec.slug || '.png')
            returning id into v_id;
            insert into public.product_images (product_id, path, position)
            values (v_id, v_owner::text || '/demo/' || spec.slug || '.png', 0);
        end if;
    end loop;

    -- 6. Alamat (2 untuk user@letcycle.test, 1 untuk akun penjual contoh sebagai pembeli) -----------------
    for spec in
        select * from (values
            (v_user,   'Rumah Demo',  '35.73', 'Jalan Contoh Melati No. 12, RT 01/RW 03 (data demo)'),
            (v_user,   'Kantor Demo', '35.78', 'Jalan Contoh Pahlawan No. 8, Lantai 2 (data demo)'),
            (v_seller, 'Alamat Demo', '35.78', 'Jalan Contoh Kenanga No. 21 (data demo)')
        ) as t(uid, label, city_code, full_address)
    loop
        if not exists (select 1 from public.addresses where user_id = spec.uid and label = spec.label) then
            select * into v_city from public.cities where code = spec.city_code;
            insert into public.addresses (user_id, label, recipient, phone, full_address, city, city_code, lat, lng, is_default)
            values (spec.uid, spec.label, 'Penerima Demo', '0800 0000 0001', spec.full_address, v_city.name, v_city.code,
                    v_city.lat, v_city.lng,
                    not exists (select 1 from public.addresses a where a.user_id = spec.uid and a.is_default));
        end if;
    end loop;
    select id into v_addr_u1 from public.addresses where user_id = v_user and label = 'Rumah Demo';
    select id into v_addr_u2 from public.addresses where user_id = v_user and label = 'Kantor Demo';
    select id into v_addr_s  from public.addresses where user_id = v_seller and label = 'Alamat Demo';

    -- 7. Pesanan. Ongkir dari shipping_breakdown memakai keranjang sementara; keranjang asli disimpan & dikembalikan.
    create temp table seed_cart_stash on commit drop as
        select * from public.cart_items where user_id in (v_user, v_seller);
    delete from public.cart_items where user_id in (v_user, v_seller);

    for spec in
        select * from (values
            -- kode,           pembeli, alamat,   penjual,  item (sku:qty),        status,      hari lalu
            ('LC-DEMO-B01', 'user',   'u2', 'seller', 'DEMO-01:1',             'unpaid',    0),
            ('LC-DEMO-B02', 'user',   'u1', 'seller', 'DEMO-03:2',             'paid',      1),
            ('LC-DEMO-B03', 'user',   'u1', 'seller', 'DEMO-04:1',             'shipped',   3),
            ('LC-DEMO-B04', 'user',   'u1', 'seller', 'DEMO-02:1,DEMO-08:1',   'completed', 9),
            ('LC-DEMO-B05', 'user',   'u2', 'seller', 'DEMO-06:3',             'cancelled', 6),
            ('LC-DEMO-S01', 'seller', 's',  'user',   'DEMO-11:4',             'paid',      0),
            ('LC-DEMO-S02', 'seller', 's',  'user',   'DEMO-13:2',             'packed',    1),
            ('LC-DEMO-S03', 'seller', 's',  'user',   'DEMO-12:1',             'shipped',   2),
            ('LC-DEMO-S04', 'seller', 's',  'user',   'DEMO-15:5,DEMO-11:1',   'completed', 8),
            ('LC-DEMO-S05', 'seller', 's',  'user',   'DEMO-14:1',             'cancelled', 5)
        ) as t(code, buyer, addr, seller, items, status, days_ago)
    loop
        select id into v_id from public.orders where code = spec.code;
        if v_id is not null then
            v_order_ids := v_order_ids || v_id;
            continue;
        end if;
        v_buyer := case spec.buyer when 'user' then v_user else v_seller end;
        v_owner := case spec.seller when 'user' then v_user else v_seller end;
        v_addr  := case spec.addr when 'u1' then v_addr_u1 when 'u2' then v_addr_u2 else v_addr_s end;
        v_when  := now() - make_interval(days => spec.days_ago) - interval '2 hours';

        foreach item in array string_to_array(spec.items, ',') loop
            v_sku := split_part(item, ':', 1);
            v_qty := split_part(item, ':', 2)::int;
            insert into public.cart_items (user_id, product_id, qty)
            select v_buyer, p.id, v_qty from public.products p where p.seller_id = v_owner and p.sku = v_sku;
        end loop;

        select * into b from public.shipping_breakdown(v_buyer, v_addr) x where x.seller_id = v_owner;
        if not found then
            raise exception 'Ongkir untuk % tidak bisa dihitung (periksa lokasi toko & alamat).', spec.code;
        end if;

        insert into public.orders (
            code, buyer_id, seller_id, address_snapshot, subtotal, shipping_fee, total, status, pay_deadline,
            origin_city_code, destination_city_code, shipping_zone, shipping_service,
            actual_weight_kg, volume_weight_kg, billable_weight_kg, shipping_rate_per_kg,
            payment_environment, payment_method, paid_at, shipped_at, completed_at, cancelled_at, created_at
        )
        select spec.code, v_buyer, v_owner,
               jsonb_build_object('label', a.label, 'recipient', a.recipient, 'phone', a.phone, 'full_address', a.full_address,
                                  'city', a.city, 'city_code', a.city_code, 'lat', a.lat, 'lng', a.lng),
               b.subtotal, b.shipping_fee, b.subtotal + b.shipping_fee, -- total dihitung ulang trigger (+ biaya layanan)
               spec.status,
               case when spec.status = 'unpaid' then now() + interval '7 days' else v_when + interval '24 hours' end,
               b.origin_city_code, b.destination_city_code, b.zone, b.service,
               b.actual_weight_kg, b.volume_weight_kg, b.billable_weight_kg, b.rate_per_kg,
               case when spec.status in ('unpaid', 'cancelled') then null else 'dummy' end,
               case when spec.status in ('unpaid', 'cancelled') then null else 'simulasi' end,
               case when spec.status in ('paid', 'packed', 'shipped', 'completed') then v_when + interval '20 minutes' end,
               case when spec.status in ('shipped', 'completed') then v_when + interval '1 day' end,
               case when spec.status = 'completed' then v_when + interval '3 days' end,
               case when spec.status = 'cancelled' then v_when + interval '1 day' end,
               v_when
        from public.addresses a where a.id = v_addr
        returning * into v_order;

        insert into public.order_items (order_id, product_id, name_snapshot, price_snapshot, image_snapshot, qty)
        select v_order.id, p.id, p.name, p.price, p.image_path, c.qty
        from public.cart_items c join public.products p on p.id = c.product_id
        where c.user_id = v_buyer and p.seller_id = v_owner;
        delete from public.cart_items where user_id = v_buyer;

        -- Pengiriman Kurir LetCycle untuk pesanan dikirim / selesai (agar layar Lacak paket terisi).
        if spec.status in ('shipped', 'completed') then
            v_ship := public.shipment_create(v_order, 'internal');
            update public.orders set courier = 'Kurir LetCycle', tracking_number = v_ship.tracking_number where id = v_order.id;
            update public.shipments
            set status = case when spec.status = 'completed' then 'delivered' else 'in_transit' end,
                ready_at = v_when + interval '20 hours', picked_up_at = v_when + interval '1 day',
                delivered_at = case when spec.status = 'completed' then v_when + interval '3 days' end,
                current_city_code = case when spec.status = 'completed' then destination_city_code else origin_city_code end
            where id = v_ship.id;
            insert into public.shipment_events (shipment_id, status, title, description, city_code, is_major, actor_role, created_at)
            values
                (v_ship.id, 'ready', 'Paket siap dijemput', 'Penjual sudah mengemas paket.', v_ship.origin_city_code, true, 'seller', v_when + interval '20 hours'),
                (v_ship.id, 'picked_up', 'Paket dijemput kurir', 'Kurir LetCycle menjemput paket di toko.', v_ship.origin_city_code, true, 'courier', v_when + interval '1 day'),
                (v_ship.id, 'in_transit', 'Paket dalam perjalanan', 'Paket menuju kota tujuan.', v_ship.origin_city_code, false, 'courier', v_when + interval '1 day 4 hours');
            if spec.status = 'completed' then
                insert into public.shipment_events (shipment_id, status, title, description, city_code, is_major, actor_role, created_at)
                values (v_ship.id, 'delivered', 'Pesanan diterima pembeli', 'Pembeli sudah mengonfirmasi barang diterima.',
                        v_ship.destination_city_code, true, 'buyer', v_when + interval '3 days');
            end if;
        end if;
        v_order_ids := v_order_ids || v_order.id;
    end loop;

    insert into public.cart_items select * from seed_cart_stash on conflict do nothing;

    -- 8. Ulasan (2) dari pesanan selesai LC-DEMO-B04 ---------------------------------------------------
    insert into public.reviews (order_id, product_id, buyer_id, rating, comment)
    select o.id, i.product_id, v_user, r.rating, r.comment
    from public.orders o
    join public.order_items i on i.order_id = o.id
    join public.products p on p.id = i.product_id
    join (values ('DEMO-02', 5::smallint, 'Toplesnya bersih dan rapi, dikemas aman. (ulasan demo)'),
                 ('DEMO-08', 4::smallint, 'Tatakannya halus, warnanya sedikit beda dari foto. (ulasan demo)')) as r(sku, rating, comment)
      on r.sku = p.sku
    where o.code = 'LC-DEMO-B04'
    on conflict (order_id, product_id) do nothing;

    -- 9. Wishlist (5 produk toko contoh) ---------------------------------------------------------------
    insert into public.wishlists (user_id, product_id)
    select v_user, p.id from public.products p
    where p.seller_id = v_seller and p.sku in ('DEMO-01', 'DEMO-04', 'DEMO-05', 'DEMO-07', 'DEMO-08')
    on conflict do nothing;

    -- 10. Setoran sampah (5): 3 selesai, 1 menunggu ditimbang, 1 dibatalkan -----------------------------
    for spec in
        select * from (values
            ('Data demo: botol PET dari rumah',      'Plastik PET (botol)',               'Bank Sampah Bumi Asri',           2.5, 'completed', 20),
            ('Data demo: kardus bekas pindahan',      'Kertas dan kardus',                 'Pusat Daur Ulang Tlogomas',       6.0, 'completed', 14),
            ('Data demo: kaleng minuman arisan',      'Logam (kaleng aluminium)',          'Bank Sampah Contoh Sumbersari',   1.2, 'completed', 7),
            ('Data demo: galon & botol sampo',        'Plastik HDPE (galon, botol sampo)', 'TPS Contoh Blimbing',             3.0, 'scheduled', 1),
            ('Data demo: botol kaca (batal disetor)', 'Botol kaca',                        'TPS Purwokerto Sejahtera',        4.0, 'cancelled', 4)
        ) as t(note, waste, tps, kg, status, days_ago)
    loop
        if not exists (select 1 from public.deposits where user_id = v_user and note = spec.note) then
            insert into public.deposits (user_id, waste_category_id, tps_location_id, weight_kg, note, created_at)
            values (v_user, (select id from public.waste_categories where name = spec.waste),
                    (select id from public.tps_locations where name = spec.tps order by id limit 1),
                    spec.kg, spec.note, now() - make_interval(days => spec.days_ago))
            returning id into v_dep;
            if spec.status <> 'scheduled' then
                update public.deposits set status = spec.status where id = v_dep;
            end if;
        end if;
    end loop;

    -- 11. Notifikasi (5) untuk user@letcycle.test, tanpa push -----------------------------------------
    insert into public.notifications (user_id, title, body, link, data, read_at, created_at)
    select v_user, n.title, n.body, null, n.data, n.read_at, n.created_at
    from (values
        ('Pesanan dikirim', 'Pesanan LC-DEMO-B03 sedang dikirim Kurir LetCycle.',
            jsonb_build_object('url', '/orders/' || v_order_ids[3] || '/tracking', 'category', 'orders'), null::timestamptz, now() - interval '2 days'),
        ('Pesanan baru perlu diproses', 'Pesanan LC-DEMO-S01 sudah dibayar. Segera proses.',
            jsonb_build_object('url', '/orders/' || v_order_ids[6], 'category', 'orders'), null::timestamptz, now() - interval '3 hours'),
        ('Selesaikan pembayaran', 'Pesanan LC-DEMO-B01 menunggu pembayaran QRIS.',
            jsonb_build_object('url', '/orders/pay/' || v_order_ids[1], 'category', 'orders'), null::timestamptz, now() - interval '1 hour'),
        ('Setoran selesai ditimbang', 'Setoran kaleng aluminium 1,2 kg sudah ditimbang.',
            jsonb_build_object('url', '/deposits', 'category', 'deposits'), now() - interval '6 days', now() - interval '7 days'),
        ('Berita baru', 'Lima Kebiasaan Kecil Mengurangi Sampah Plastik',
            jsonb_build_object('url', '/news', 'category', 'news'), now() - interval '1 day', now() - interval '1 day')
    ) as n(title, body, data, read_at, created_at)
    where not exists (select 1 from public.notifications x where x.user_id = v_user and x.title = n.title and x.body = n.body);

    -- Nyalakan lagi trigger notifikasi/push.
    alter table public.notifications enable trigger notifications_push;
    alter table public.news enable trigger news_notify_published;
    alter table public.orders enable trigger orders_notify;
    alter table public.deposits enable trigger deposits_notify_completed;

    raise notice 'Data demo selesai. Jalankan supabase/count_demo.sql untuk menghitung isinya.';
end
$seed$;
