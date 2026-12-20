import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

/** Status aplikasi saat ini: 'active' (dibuka), 'background', atau 'inactive' (iOS, mis. saat beralih app). */
export function useAppState(): AppStateStatus {
  const [state, setState] = useState<AppStateStatus>(
    // Tipe RN menyebut currentState bisa null sebelum status pertama diketahui; anggap aktif.
    () => (AppState.currentState as AppStateStatus | null | undefined) ?? 'active',
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', setState);
    return () => subscription.remove();
  }, []);

  return state;
}
