// Unggah foto produk demo (supabase/demo-images/*.png) ke bucket product-images, di folder milik masing-masing
// penjual: <id-penjual>/demo/<slug>.png (aturan RLS Storage: folder pertama = id pemilik).
// Email & kata sandi HANYA dari variabel lingkungan; tidak ditulis ke file atau log.
//
// PowerShell:
//   $env:SEED_SELLER_EMAIL="email-penjual-contoh"; $env:SEED_SELLER_PASSWORD="..."; $env:SEED_USER_PASSWORD="..."
//   node scripts/demo/upload-images.mjs
// Bash:
//   SEED_SELLER_EMAIL=... SEED_SELLER_PASSWORD=... SEED_USER_PASSWORD=... node scripts/demo/upload-images.mjs
// Opsional: SEED_USER_EMAIL (bawaan user@letcycle.test). URL & publishable key dibaca dari .env.production.
import { readFileSync } from 'node:fs';

import { DEMO_PRODUCTS } from './products.mjs';

const env = Object.fromEntries(
  readFileSync('.env.production', 'utf8')
    .split(/\r?\n/)
    .filter((line) => /^[A-Z0-9_]+=/.test(line))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).trim().replace(/^"|"$/g, '')]),
);
const url = env.EXPO_PUBLIC_SUPABASE_URL;
const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY tidak ada di .env.production');

const accounts = {
  seller: { email: process.env.SEED_SELLER_EMAIL, password: process.env.SEED_SELLER_PASSWORD, label: 'penjual contoh' },
  user: { email: process.env.SEED_USER_EMAIL ?? 'user@letcycle.test', password: process.env.SEED_USER_PASSWORD, label: 'user@letcycle.test' },
};
for (const [name, a] of Object.entries(accounts)) {
  if (!a.email || !a.password) {
    throw new Error(`Isi variabel lingkungan untuk akun ${a.label}: ${name === 'seller' ? 'SEED_SELLER_EMAIL dan SEED_SELLER_PASSWORD' : 'SEED_USER_PASSWORD'}`);
  }
}

async function login({ email, password, label }) {
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Gagal masuk sebagai ${label}: ${body.error_code ?? body.msg ?? res.status}`);
  return { token: body.access_token, uid: body.user.id };
}

let failed = 0;
for (const [owner, account] of Object.entries(accounts)) {
  const { token, uid } = await login(account);
  for (const p of DEMO_PRODUCTS.filter((x) => x.owner === owner)) {
    const path = `${uid}/demo/${p.slug}.png`;
    const res = await fetch(`${url}/storage/v1/object/product-images/${path}`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'image/png', 'x-upsert': 'true', 'Cache-Control': 'max-age=3600' },
      body: readFileSync(`supabase/demo-images/${p.slug}.png`),
    });
    if (!res.ok) {
      failed++;
      console.log(`✗ ${p.slug} (${account.label}) → HTTP ${res.status} ${(await res.text()).slice(0, 120)}`);
      continue;
    }
    // Pastikan bisa dibuka publik (bucket product-images publik).
    const check = await fetch(`${url}/storage/v1/object/public/product-images/${path}`, { method: 'HEAD' });
    console.log(`${check.ok ? '✓' : '✗'} ${p.slug} (${account.label})${check.ok ? '' : ` → publik HTTP ${check.status}`}`);
    if (!check.ok) failed++;
  }
}
console.log(failed ? `\n${failed} foto gagal.` : '\nSemua foto demo terunggah.');
process.exit(failed ? 1 : 0);
