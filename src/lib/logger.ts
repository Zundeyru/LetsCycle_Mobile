import { IS_PRODUCTION } from '@/constants/env';

/**
 * Satu pintu untuk log (Week 14).
 * - Development: semua level tampil di konsol Metro.
 * - Production: hanya `error`, sudah DISAMARKAN (token, email, push token, nomor HP tidak ikut).
 * Ganti `console.*` langsung dengan logger agar tidak ada data pribadi bocor ke log perangkat.
 */
const REDACTIONS: [RegExp, string][] = [
  [/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[jwt]'], // access/refresh token Supabase
  [/ExponentPushToken\[[^\]]+\]/g, '[push-token]'],
  [/sb_(publishable|secret)_[\w-]+/g, '[supabase-key]'],
  [/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]'],
  [/(\+62|62|0)8\d{7,11}/g, '[telepon]'],
];

export function redact(text: string): string {
  return REDACTIONS.reduce((current, [pattern, replacement]) => current.replace(pattern, replacement), text);
}

function describe(value: unknown): string {
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** Production: hanya ringkasan teks yang sudah disamarkan, tanpa objek mentah (yang bisa memuat data pribadi). */
function safe(args: unknown[]): string {
  return redact(args.map(describe).join(' ')).slice(0, 500);
}

export const logger = {
  debug(...args: unknown[]) {
    if (!IS_PRODUCTION) console.debug(...args);
  },
  info(...args: unknown[]) {
    if (!IS_PRODUCTION) console.info(...args);
  },
  warn(...args: unknown[]) {
    if (!IS_PRODUCTION) console.warn(...args);
  },
  error(...args: unknown[]) {
    if (IS_PRODUCTION) console.error(safe(args));
    else console.error(...args);
  },
};
