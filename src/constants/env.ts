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
