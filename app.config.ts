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

/**
 * Kunci Google Maps Android untuk react-native-maps (peta TPS & pemilih titik lokasi). Di SDK 58 kuncinya
 * diberikan lewat config plugin `react-native-maps` (`androidGoogleMapsApiKey`), bukan android.config.googleMaps.
 * Sumbernya variabel lingkungan GOOGLE_MAPS_ANDROID_API_KEY (BUKAN EXPO_PUBLIC_*): isi di EAS environment
 * variables untuk build, atau di .env.local saat `npx expo prebuild/run` lokal. Lihat README bagian Peta.
 * Expo Go tidak butuh kunci ini.
 */
const googleMapsAndroidKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;

/**
 * Firebase (FCM) untuk push notification Android. google-services.json berisi pengenal publik (boleh di-commit,
 * sesuai dokumentasi Expo). Kunci service account FCM V1 yang RAHASIA tidak disimpan di sini: diunggah ke EAS.
 */
const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? 'LetCycle',
  slug: config.slug ?? 'LetsCycle_Mobile',
  plugins: [
    ...(config.plugins ?? []),
    ...(googleMapsAndroidKey ? [['react-native-maps', { androidGoogleMapsApiKey: googleMapsAndroidKey }] as [string, object]] : []),
  ],
  android: {
    ...config.android,
    googleServicesFile,
    // SYSTEM_ALERT_WINDOW hanya dipakai overlay mode pengembangan -> diblokir di build untuk pengguna.
    blockedPermissions: [
      ...(config.android?.blockedPermissions ?? []),
      ...(APP_ENV === 'development' ? [] : ['android.permission.SYSTEM_ALERT_WINDOW']),
    ],
  },
  extra: {
    ...config.extra,
    appEnv: APP_ENV,
    // Dibaca aplikasi (src/lib/location/mapsAvailability.ts): tanpa kunci, APK Android memakai tampilan pengganti
    // peta (bukan peta abu-abu kosong). Hanya penanda ada/tidak — kuncinya sendiri tidak ikut ke `extra`.
    googleMapsConfigured: !!googleMapsAndroidKey,
  },
});
