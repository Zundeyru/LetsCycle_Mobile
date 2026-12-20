/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.1 STATE
 *     2.2 FUNCTION
 *     2.3 RETURN
 */

// 1.1 IMPORT SECTION
import { useState } from 'react';
import { Alert, Platform } from 'react-native';

import { openAppSettings } from '@/lib/device/openSettings';
import { profilePhotoService } from '@/services/ProfilePhotoService';

const DENIED_MESSAGE = 'Izin galeri diperlukan untuk memilih foto profil.';

// 1.2 EXPORT FUNCTION
/** Pilih satu foto persegi dari galeri. Mengembalikan null bila ditolak, dibatalkan, atau gagal. */
export function useImagePicker() {
  // 2.1 STATE
  const [error, setError] = useState('');

  // 2.2 FUNCTION
  function showPermissionDenied(canAskAgain: boolean) {
    setError(DENIED_MESSAGE); // Alert tidak tampil di web, jadi pesannya juga ditulis di layar.
    if (Platform.OS === 'web') return;
    Alert.alert(
      'Izin ditolak',
      DENIED_MESSAGE,
      canAskAgain
        ? [{ text: 'OK' }]
        : [
            { text: 'Batal', style: 'cancel' },
            { text: 'Buka Pengaturan', onPress: () => void openAppSettings() },
          ],
    );
  }

  async function pickImage(): Promise<string | null> {
    setError('');
    try {
      const result = await profilePhotoService.pickFromGallery();
      if (result.type === 'denied') showPermissionDenied(result.canAskAgain);
      return result.type === 'picked' ? result.uri : null;
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : 'Galeri tidak dapat dibuka.');
      return null;
    }
  }

  // 2.3 RETURN
  return { error, pickImage, clearError: () => setError('') };
}
