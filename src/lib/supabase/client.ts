import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { IS_PRODUCTION } from '@/constants/env';

import { secureSessionStorage } from './secureSessionStorage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    'EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY belum diisi. Lihat .env.example (.env.development / .env.production).',
  );
}
// Week 14: build untuk pengguna hanya boleh berbicara dengan endpoint HTTPS.
if (IS_PRODUCTION && !supabaseUrl.startsWith('https://')) {
  throw new Error('Build production membutuhkan EXPO_PUBLIC_SUPABASE_URL berawalan https://.');
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/** Didaftarkan AuthProvider: dipanggil saat database menolak sesi (401) di request mana pun. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler;
}

/**
 * Batas waktu request (Week 14): koneksi yang menggantung berakhir dengan pesan "Koneksi bermasalah".
 *
 * Coba ulang otomatis TIDAK dibuat di sini: supabase-js (postgrest-js 2.120) sudah mengulang sendiri
 * hanya untuk GET/HEAD saat galat jaringan atau 503/520 (3x, jeda 1-2-4 dtk) dan tidak pernah untuk
 * POST/PATCH/DELETE — persis aturan "retry hanya untuk operasi yang aman diulang". Lapisan kedua di sini
 * sempat membuat 1 kegagalan menjadi 8 percobaan (terukur saat uji B3), jadi dihapus.
 */
const REQUEST_TIMEOUT_MS = 15_000;
const UPLOAD_TIMEOUT_MS = 60_000;

/**
 * Galat batas waktu. Namanya 'AbortError' DENGAN SENGAJA: postgrest-js tidak mengulang request yang
 * dibatalkan, sehingga pengguna melihat pesan setelah 15 dtk (bukan 4 x 15 dtk). Pesannya memuat
 * "timeout" sehingga tetap dikenali sebagai galat koneksi (lihat translateDatabaseError & classifyError).
 */
class RequestTimeoutError extends Error {
  constructor() {
    super('Permintaan melewati batas waktu (timeout).');
    this.name = 'AbortError';
  }
}

/** fetch + batas waktu. Pembatalan dari pemanggil (AbortController layar) tetap diteruskan. */
async function fetchWithTimeout(input: string | Request | URL, init: RequestInit | undefined, timeoutMs: number) {
  const controller = new AbortController();
  const outer = init?.signal;
  const forwardAbort = () => controller.abort();
  if (outer?.aborted) controller.abort();
  outer?.addEventListener('abort', forwardAbort);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    return await fetch(input instanceof URL ? input.href : input, { ...init, signal: controller.signal });
  } catch (error) {
    if (timedOut) throw new RequestTimeoutError();
    throw error;
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', forwardAbort);
  }
}

/**
 * RESPONSE INTERCEPTOR (Week 5). Request interceptor-nya dikerjakan supabase-js sendiri: setiap
 * request membawa `Authorization: Bearer <access token JWT>`. Di sini setiap respons diperiksa;
 * 401 dari database/storage berarti sesi tidak berlaku lagi, jadi pengguna dikeluarkan secara
 * terpusat. Endpoint /auth/v1/ dikecualikan karena 400/401 di sana berarti salah kata sandi.
 */
const interceptedFetch: typeof fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const timeoutMs = url.includes('/storage/v1/') ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS;
  const response = await fetchWithTimeout(input, init, timeoutMs);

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
