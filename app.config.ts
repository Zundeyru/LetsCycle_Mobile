import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Konfigurasi dinamis (Week 14): app.json = konfigurasi dasar, file ini menyesuaikan per lingkungan.
 * APP_ENV diisi profil EAS (eas.json -> build.<profil>.env) atau terminal; default development.
 */
type AppEnv = 'development' | 'preview' | 'production';
const APP_ENV: AppEnv = ['preview', 'production'].includes(process.env.APP_ENV ?? '')
  ? (process.env.APP_ENV as AppEnv)
  : 'development';

// EAS membaca config ini TANPA memuat .env, jadi URL bisa kosong di sini (nilai sebenarnya tertanam saat bundling
// dari .env.production). Yang ditolak hanya URL yang terisi tetapi bukan HTTPS; cek runtime ada di supabase/client.ts.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
if (APP_ENV !== 'development' && supabaseUrl && !supabaseUrl.startsWith('https://')) {
  throw new Error(`[app.config] APP_ENV=${APP_ENV} membutuhkan EXPO_PUBLIC_SUPABASE_URL berawalan https://.`);
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? 'LetCycle',
  slug: config.slug ?? 'LetsCycle_Mobile',
  android: {
    ...config.android,
    // SYSTEM_ALERT_WINDOW hanya dipakai overlay mode pengembangan -> diblokir di build untuk pengguna.
    blockedPermissions: [
      ...(config.android?.blockedPermissions ?? []),
      ...(APP_ENV === 'development' ? [] : ['android.permission.SYSTEM_ALERT_WINDOW']),
    ],
  },
  extra: {
    ...config.extra,
    appEnv: APP_ENV,
  },
});
