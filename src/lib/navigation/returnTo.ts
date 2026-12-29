import { router, type Href } from 'expo-router';

/**
 * Hanya terima tujuan internal aplikasi (mis. "/deposits"), agar parameter returnTo tidak bisa
 * dipakai untuk mengarahkan ke luar aplikasi atau kembali ke layar login.
 */
export function safeReturnTo(value: unknown): Href | null {
  if (typeof value !== 'string') return null;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('://')) return null;
  if (value.startsWith('/(auth)') || ['/login', '/register', '/start', '/verify'].includes(value.split('?')[0])) return null;
  return value as Href;
}

/** Tamu menekan aksi yang butuh akun: buka login, lalu kembali ke layar asal setelah masuk. */
export function requireLogin(returnTo: string) {
  router.push({ pathname: '/(auth)/login', params: { returnTo } });
}
