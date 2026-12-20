/**
 * Galat yang pesannya aman ditampilkan ke pengguna (Bahasa Indonesia).
 * Nama kelas AuthError dipertahankan dari versi awal; dipakai untuk semua galat aplikasi
 * (auth, database, storage, validasi), bukan hanya autentikasi.
 */
export type AuthErrorCode =
  | 'VALIDATION'
  | 'EMAIL_TAKEN'
  | 'EMAIL_NOT_CONFIRMED'
  | 'INVALID_CREDENTIALS'
  | 'UNAUTHORIZED'
  | 'SUSPENDED'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'QUOTA_EXCEEDED'
  | 'NOT_FOUND'
  | 'NETWORK'
  | 'SERVER';

export class AuthError extends Error {
  constructor(
    message: string,
    readonly code: AuthErrorCode,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'AuthError';
  }
}

/** Dicek lewat nama, bukan instanceof, agar tetap benar walau kelasnya dibundel lebih dari sekali. */
export function isAuthError(error: unknown): error is AuthError {
  return error instanceof Error && error.name === 'AuthError' && typeof (error as AuthError).code === 'string';
}

/** Pesan galat untuk ditampilkan, dengan pesan cadangan bila galatnya tidak dikenal. */
export function errorMessage(error: unknown, fallback: string): string {
  return isAuthError(error) ? error.message : fallback;
}
