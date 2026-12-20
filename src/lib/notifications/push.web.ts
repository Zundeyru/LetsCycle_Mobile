import { AuthError } from '@/shared/errors';

export type PushPermission = { status: 'granted' | 'denied' | 'undetermined'; canAskAgain: boolean };

/** Web: push Expo tidak didukung. Riwayat notifikasi tetap bisa dibuka di layar Notifikasi. */
export const PushDevice = {
  isSupported: false,
  permission: async (): Promise<PushPermission> => ({ status: 'denied', canAskAgain: false }),
  request: async (): Promise<PushPermission> => ({ status: 'denied', canAskAgain: false }),
  token: async (): Promise<string> => {
    throw new AuthError('Push notification hanya tersedia di aplikasi Android/iOS.', 'VALIDATION');
  },
  platform: (): 'ios' | 'android' => 'android',
  deviceName: (): string | null => null,
  onTokenChange: (_listener: () => void) => () => undefined,
};
