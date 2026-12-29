import { logger } from '@/lib/logger';
import { AuthError, ERROR_MESSAGES, isAuthError, type AuthErrorCode } from '@/shared/errors';

/** Fitur yang butuh pembaruan server (migrasi belum dijalankan): pesan untuk pengguna, detail di log. */
const FEATURE_NOT_READY = 'Fitur ini belum bisa dipakai sekarang. Coba lagi nanti.';

/**
 * Menerjemahkan galat supabase-js menjadi AuthError berbahasa Indonesia.
 * Pesannya sama dengan LetCycle Web (public/Dashboard/src/services/ServiceError.js) agar
 * pengguna mendapat pesan yang sama di kedua platform.
 */

interface SupabaseLikeError {
  name?: string;
  message?: string;
  code?: string;
  status?: number;
  statusCode?: string | number;
}

const AUTH_MESSAGES: Record<string, [AuthErrorCode, string]> = {
  invalid_credentials: ['INVALID_CREDENTIALS', 'Email atau kata sandi salah.'],
  email_not_confirmed: ['EMAIL_NOT_CONFIRMED', 'Email kamu belum dikonfirmasi. Masukkan kode yang kami kirim ke email kamu.'],
  // Supabase memakai otp_expired untuk kode yang SALAH maupun yang sudah kedaluwarsa.
  otp_expired: ['VALIDATION', 'Kode salah atau sudah kedaluwarsa. Periksa lagi, atau kirim ulang kode.'],
  otp_disabled: ['FORBIDDEN', 'Konfirmasi dengan kode sedang dinonaktifkan. Gunakan tautan di email kamu.'],
  user_already_exists: ['EMAIL_TAKEN', 'Email sudah terdaftar. Silakan masuk.'],
  email_exists: ['EMAIL_TAKEN', 'Email sudah terdaftar. Silakan masuk.'],
  weak_password: ['VALIDATION', 'Kata sandi terlalu lemah. Gunakan minimal 8 karakter yang sulit ditebak.'],
  email_address_invalid: ['VALIDATION', 'Alamat email tidak dapat digunakan.'],
  validation_failed: ['VALIDATION', 'Data yang dikirim tidak valid.'],
  signup_disabled: ['FORBIDDEN', 'Pendaftaran akun baru sedang ditutup.'],
  over_request_rate_limit: ['RATE_LIMITED', 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.'],
  over_email_send_rate_limit: ['RATE_LIMITED', 'Terlalu sering meminta kode. Tunggu beberapa menit lalu coba lagi.'],
  session_not_found: ['UNAUTHORIZED', 'Sesi Anda sudah berakhir. Silakan masuk lagi.'],
  refresh_token_not_found: ['UNAUTHORIZED', 'Sesi Anda sudah berakhir. Silakan masuk lagi.'],
  bad_jwt: ['UNAUTHORIZED', 'Sesi Anda tidak valid. Silakan masuk lagi.'],
};

export const SESSION_EXPIRED_MESSAGE = 'Sesi Anda sudah berakhir. Silakan masuk lagi.';

function isNetworkError(error: SupabaseLikeError | null | undefined): boolean {
  return (
    error?.name === 'AuthRetryableFetchError' ||
    error?.name === 'TypeError' ||
    error?.name === 'TimeoutError' ||
    /failed to fetch|network request failed|networkerror|load failed|aborted|timeout/i.test(String(error?.message ?? ''))
  );
}

function networkError(cause: unknown): AuthError {
  return new AuthError(ERROR_MESSAGES.network, 'NETWORK', { cause });
}

/** Galat dari supabase.auth.* */
export function translateAuthError(error: unknown): AuthError {
  if (isAuthError(error)) return error;
  const e = error as SupabaseLikeError | null;
  if (isNetworkError(e)) return networkError(error);

  const known = e?.code ? AUTH_MESSAGES[e.code] : undefined;
  if (known) return new AuthError(known[1], known[0], { cause: error });
  if (e?.status === 429) return new AuthError(AUTH_MESSAGES.over_request_rate_limit[1], 'RATE_LIMITED', { cause: error });
  return new AuthError('Permintaan akun tidak dapat diproses. Coba lagi beberapa saat lagi.', 'SERVER', { cause: error });
}

/** Galat dari supabase.from(...) / supabase.rpc(...) (PostgREST). */
export function translateDatabaseError(error: unknown): AuthError {
  if (isAuthError(error)) return error;
  const e = error as SupabaseLikeError | null;
  if (isNetworkError(e)) return networkError(error);

  switch (e?.code) {
    case '42501': // ditolak Row Level Security / hak kolom
      return new AuthError('Anda tidak memiliki izin untuk melakukan aksi ini.', 'FORBIDDEN', { cause: error });
    case '23505':
      return new AuthError('Data yang sama sudah ada.', 'CONFLICT', { cause: error });
    case '23514':
    case '22001':
    case '22P02':
      return new AuthError('Data tidak memenuhi aturan yang berlaku.', 'VALIDATION', { cause: error });
    case 'P0001': // raise exception dari fungsi/trigger database: pesannya sudah berbahasa Indonesia
      return new AuthError(e.message ?? 'Permintaan ditolak.', 'VALIDATION', { cause: error });
    case 'PGRST116':
      return new AuthError('Data tidak ditemukan.', 'NOT_FOUND', { cause: error });
    case 'PGRST205':
    case '42P01':
      logger.warn('Database: tabel belum ada (jalankan migrasi Supabase).', e?.code, e?.message);
      return new AuthError(FEATURE_NOT_READY, 'SERVER', { cause: error });
    case 'PGRST202':
    case '42883':
      // Fungsi RPC belum ada (migrasi terbaru belum dijalankan): detail hanya di log.
      logger.warn('Database: fungsi RPC belum ada (jalankan migrasi Supabase terbaru).', e?.code, e?.message);
      return new AuthError(FEATURE_NOT_READY, 'SERVER', { cause: error });
    case 'PGRST301':
    case 'PGRST303':
    case '28000':
      return new AuthError(SESSION_EXPIRED_MESSAGE, 'UNAUTHORIZED', { cause: error });
    default:
      return new AuthError(ERROR_MESSAGES.server, 'SERVER', { cause: error });
  }
}

/** Galat dari supabase.storage.* */
export function translateStorageError(error: unknown): AuthError {
  if (isAuthError(error)) return error;
  const e = error as SupabaseLikeError | null;
  if (isNetworkError(e)) return networkError(error);

  const status = Number(e?.statusCode ?? e?.status ?? 0);
  const message = String(e?.message ?? '');
  if (status === 413 || /exceeded the maximum allowed size|too large/i.test(message)) {
    return new AuthError('Ukuran foto maksimal 2 MB.', 'PAYLOAD_TOO_LARGE', { cause: error });
  }
  if (status === 415 || /mime type/i.test(message)) {
    return new AuthError('Format foto harus JPG, PNG, atau WebP.', 'UNSUPPORTED_MEDIA_TYPE', { cause: error });
  }
  if (status === 401) return new AuthError(SESSION_EXPIRED_MESSAGE, 'UNAUTHORIZED', { cause: error });
  if (status === 403 || /row-level security/i.test(message)) {
    return new AuthError('Anda tidak memiliki izin untuk mengunggah file ini.', 'FORBIDDEN', { cause: error });
  }
  if (status === 404) return new AuthError('File tidak ditemukan.', 'NOT_FOUND', { cause: error });
  return new AuthError('File tidak dapat diproses. Coba lagi beberapa saat lagi.', 'SERVER', { cause: error });
}
