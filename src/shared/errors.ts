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

/** Respons server tidak sesuai bentuk yang diharapkan (mis. bukan array). Layar menampilkan pesan, bukan crash. */
export class InvalidResponseError extends Error {
  constructor(context: string) {
    super(`Respons tidak valid: ${context}`);
    this.name = 'InvalidResponseError';
  }
}

/** Week 14: jenis galat yang dibedakan aplikasi. */
export type ErrorKind =
  | 'network'
  | 'timeout'
  | 'unauthorized'
  | 'forbidden'
  | 'validation'
  | 'server'
  | 'invalid_response'
  | 'unknown';

/** Pesan baku per jenis (dipakai bila galat tidak membawa pesan yang lebih spesifik). */
export const ERROR_MESSAGES: Record<ErrorKind, string> = {
  network: 'Koneksi bermasalah. Periksa jaringan lalu coba lagi.',
  timeout: 'Koneksi bermasalah. Periksa jaringan lalu coba lagi.',
  unauthorized: 'Sesi Anda sudah berakhir. Silakan masuk lagi.',
  forbidden: 'Anda tidak memiliki izin untuk melakukan aksi ini.',
  validation: 'Data belum sesuai. Periksa kembali isian Anda.',
  server: 'Layanan sedang bermasalah. Silakan coba kembali.',
  invalid_response: 'Data dari server tidak sesuai. Silakan coba kembali.',
  unknown: 'Terjadi kendala. Silakan coba lagi.',
};

const KIND_BY_CODE: Record<AuthErrorCode, ErrorKind> = {
  VALIDATION: 'validation',
  EMAIL_TAKEN: 'validation',
  EMAIL_NOT_CONFIRMED: 'validation',
  INVALID_CREDENTIALS: 'validation',
  CONFLICT: 'validation',
  PAYLOAD_TOO_LARGE: 'validation',
  UNSUPPORTED_MEDIA_TYPE: 'validation',
  NOT_FOUND: 'validation',
  RATE_LIMITED: 'validation',
  QUOTA_EXCEEDED: 'validation',
  UNAUTHORIZED: 'unauthorized',
  SUSPENDED: 'forbidden',
  FORBIDDEN: 'forbidden',
  NETWORK: 'network',
  SERVER: 'server',
};

export interface ClassifiedError {
  kind: ErrorKind;
  /** Pesan aman untuk pengguna (Bahasa Indonesia, tanpa detail teknis). */
  message: string;
  /** Aman diulang (otomatis untuk GET, atau lewat tombol Coba lagi) tanpa efek ganda. */
  retryable: boolean;
}

/**
 * Satu pintu klasifikasi galat (Supabase, fetch, validasi). AuthError sudah membawa pesan spesifik
 * hasil terjemahan kode Supabase; galat mentah dipetakan dari nama, pesan, atau status HTTP.
 */
export function classifyError(error: unknown): ClassifiedError {
  const make = (kind: ErrorKind, message = ERROR_MESSAGES[kind]): ClassifiedError => ({
    kind,
    message,
    retryable: kind === 'network' || kind === 'timeout' || kind === 'server' || kind === 'invalid_response',
  });
  if (isAuthError(error)) {
    // Pesan AuthError dipertahankan: galat jaringan/server umum sudah memakai ERROR_MESSAGES saat diterjemahkan
    // (translateDatabaseError), sedangkan pesan spesifik — mis. "Fitur ini belum aktif di server…" atau
    // "Email atau kata sandi salah." — jauh lebih membantu daripada pesan umum.
    return make(KIND_BY_CODE[error.code] ?? 'unknown', error.message);
  }
  if (!(error instanceof Error)) return make('unknown');
  if (error.name === 'InvalidResponseError') return make('invalid_response');
  if (error.name === 'TimeoutError' || /timeout|timed out/i.test(error.message)) return make('timeout');
  if (error.name === 'TypeError' || /failed to fetch|network request failed|networkerror|load failed/i.test(error.message)) {
    return make('network');
  }
  const status = Number((error as { status?: unknown }).status ?? 0);
  if (status === 401) return make('unauthorized');
  if (status === 403) return make('forbidden');
  if (status >= 500) return make('server');
  if (status >= 400) return make('validation');
  return make('unknown');
}

/** Pesan galat untuk ditampilkan; `fallback` dipakai bila jenisnya tidak dikenali. */
export function errorMessage(error: unknown, fallback: string): string {
  const classified = classifyError(error);
  return classified.kind === 'unknown' ? fallback : classified.message;
}

/** Validasi bentuk respons daftar: bukan array -> InvalidResponseError (bukan crash di `.map()`). */
export function asArray<T>(data: unknown, context: string): T[] {
  if (!Array.isArray(data)) throw new InvalidResponseError(context);
  return data as T[];
}
