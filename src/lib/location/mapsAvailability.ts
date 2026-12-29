import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Apakah peta native (react-native-maps) bisa ditampilkan di perangkat ini.
 * - iOS: Apple Maps, tanpa kunci -> selalu bisa.
 * - Android di Expo Go: tanpa kunci sendiri -> bisa.
 * - Android development/preview/production build: butuh kunci Google Maps (GOOGLE_MAPS_ANDROID_API_KEY saat build).
 *   Tanpa kunci, peta hanya abu-abu kosong, jadi layar memakai tampilan pengganti (seperti versi web).
 * Ongkir tidak bergantung pada peta (dihitung dari kota), dan pin lokasi hanya dianjurkan.
 */
const extra = (Constants.expoConfig?.extra ?? {}) as { googleMapsConfigured?: boolean };

export const NATIVE_MAPS_AVAILABLE: boolean =
  Platform.OS !== 'android' || isRunningInExpoGo() || extra.googleMapsConfigured === true;
