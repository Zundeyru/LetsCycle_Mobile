-- =====================================================================================================
-- LetCycle — Cek akun demo (HANYA MEMBACA, tidak mengubah apa pun). Jalankan di Supabase SQL Editor.
-- Tidak memuat kata sandi. Setiap baris "ok" harus true; kolom "perbaikan" menjelaskan langkah bila false.
-- =====================================================================================================
with expected(email, role_wanted) as (
    values ('admin@letcycle.test', 'admin'),
           ('user@letcycle.test',  'user'),
           ('iqbal@gmail.com',     'user')
), found as (
    select e.email,
           e.role_wanted,
           u.id is not null                                           as akun_ada,
           u.email_confirmed_at is not null                           as email_terkonfirmasi,
           coalesce(u.banned_until <= now(), true)                    as tidak_diblokir_auth,
           coalesce(p.status, '-')                                    as status_profil,
           coalesce(u.raw_app_meta_data ->> 'role', 'user')           as role_sekarang,
           u.last_sign_in_at
    from expected e
    left join auth.users u on lower(u.email) = e.email
    left join public.profiles p on p.id = u.id
)
select email,
       akun_ada,
       email_terkonfirmasi,
       tidak_diblokir_auth,
       status_profil = 'active'        as tidak_ditangguhkan,
       role_sekarang,
       role_sekarang = role_wanted     as role_benar,
       (akun_ada and email_terkonfirmasi and tidak_diblokir_auth and status_profil = 'active'
            and role_sekarang = role_wanted) as ok,
       case
           when not akun_ada then 'Buat akun: Authentication > Users > Add user > Create new user (centang Auto Confirm User)'
           when not email_terkonfirmasi then 'Authentication > Users > pilih akun > ... > Confirm email'
           when not tidak_diblokir_auth then 'Authentication > Users > pilih akun > Unban user'
           when status_profil <> 'active' then 'Panel Admin > Pengguna > Aktifkan (atau Table Editor > profiles > status = active)'
           when role_sekarang <> role_wanted then 'Atur role: jalankan SQL perbaikan role di README bagian Akun dan data demo'
           else '-'
       end as perbaikan,
       last_sign_in_at
from found
order by email;
