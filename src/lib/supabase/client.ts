import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { secureSessionStorage } from './secureSessionStorage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    'EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY belum diisi. Salin .env.example menjadi .env.',
  );
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/** Didaftarkan AuthProvider: dipanggil saat database menolak sesi (401) di request mana pun. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler;
}

/**
 * RESPONSE INTERCEPTOR (Week 5). Request interceptor-nya dikerjakan supabase-js sendiri: setiap
 * request membawa `Authorization: Bearer <access token JWT>`. Di sini setiap respons diperiksa;
 * 401 dari database/storage berarti sesi tidak berlaku lagi, jadi pengguna dikeluarkan secara
 * terpusat. Endpoint /auth/v1/ dikecualikan karena 400/401 di sana berarti salah kata sandi.
 */
const interceptedFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const hasUserToken = new Headers(init?.headers).get('Authorization')?.startsWith('Bearer ey') ?? false;
  if (response.status === 401 && hasUserToken && !url.includes('/auth/v1/')) unauthorizedHandler?.();
  return response;
};

/**
 * Satu-satunya client Supabase di aplikasi. Project Supabase-nya sama dengan LetCycle Web, jadi
 * akun, produk, pesanan, setoran, berita, dan lokasi TPS tersinkron di kedua platform.
 *
 * - Native: sesi disimpan terenkripsi di SecureStore (Keychain/Keystore).
 * - Web: penyimpanan bawaan supabase-js (localStorage browser).
 * Keamanan data ditegakkan Row Level Security di database, bukan oleh aplikasi.
 */
export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    ...(Platform.OS !== 'web' ? { storage: secureSessionStorage } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: { fetch: interceptedFetch },
});

// Week 12 (App Lifecycle): perbarui token otomatis hanya saat aplikasi di depan layar, berhenti
// saat di latar belakang untuk menghemat baterai/jaringan. Didaftarkan sekali (tingkat modul).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
}
