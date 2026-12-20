import { router } from 'expo-router';

/** Buka tab Setoran dengan TPS terisi otomatis (dipakai "Setor di sini" dan banner geofence). */
export function openDepositForm(tpsId: number) {
  router.navigate({ pathname: '/(tabs)/deposits', params: { tpsId: String(tpsId) } });
}

/**
 * Tombol "Catat setoran" di Beranda: buka tab Setoran dengan kolom berat langsung terfokus.
 * Nilai `focus` selalu baru agar fokus terjadi lagi walau tab Setoran sudah pernah dibuka.
 */
export function openNewDepositForm() {
  router.navigate({ pathname: '/(tabs)/deposits', params: { focus: String(Date.now()) } });
}
