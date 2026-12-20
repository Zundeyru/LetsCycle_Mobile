import { router } from 'expo-router';

/** Buka tab Setoran dengan TPS terisi otomatis (dipakai "Setor di sini" dan banner geofence). */
export function openDepositForm(tpsId: number) {
  router.navigate({ pathname: '/(tabs)/deposits', params: { tpsId: String(tpsId) } });
}
