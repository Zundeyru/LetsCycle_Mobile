/**
 * Lingkungan aplikasi (Week 14). Nilai diisi saat build dari `.env.<mode>` / profil EAS
 * (EXPO_PUBLIC_APP_ENV) — tertanam di bundle, jadi hanya untuk hal yang tidak rahasia.
 */
export type AppEnv = 'development' | 'preview' | 'production';

function readAppEnv(): AppEnv {
  const value = process.env.EXPO_PUBLIC_APP_ENV;
  return value === 'production' || value === 'preview' ? value : 'development';
}

export const APP_ENV: AppEnv = readAppEnv();
/** Build untuk pengguna (preview APK & production AAB) memakai perilaku production: log minimal, tanpa detail teknis. */
export const IS_PRODUCTION = APP_ENV !== 'development' && !__DEV__;

/**
 * Panjang kode konfirmasi email ({{ .Token }}). Dokumentasi Supabase menyebut kode 6 digit; nilainya tidak
 * bisa dibaca dari server, jadi dapat diubah lewat EXPO_PUBLIC_EMAIL_OTP_LENGTH (6–10) bila proyek memakai
 * panjang lain. Kode yang ditempel dengan panjang 6–10 digit tetap diterima, jadi salah atur tidak mengunci pengguna.
 */
export const EMAIL_OTP_LENGTH: number = (() => {
  const value = Number(process.env.EXPO_PUBLIC_EMAIL_OTP_LENGTH);
  return Number.isInteger(value) && value >= 6 && value <= 10 ? value : 6;
})();
export const EMAIL_OTP_MAX_LENGTH = 10;
