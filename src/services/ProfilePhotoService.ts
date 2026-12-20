/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT CLASS
 *     2.2 FUNCTION
 */

// 1.1 IMPORT SECTION
import * as ImagePicker from 'expo-image-picker';

import { ProfileService } from '@/lib/supabase/profileService';
import { isAuthError } from '@/shared/errors';
import type { AppUser } from '@/shared/types/auth';

export type GalleryPickResult =
  | { type: 'denied'; canAskAgain: boolean }
  | { type: 'canceled' }
  | { type: 'picked'; uri: string };

// 1.2 EXPORT CLASS
/** Sumber foto dari galeri dan penyimpanan foto profil. */
export class ProfilePhotoService {
  // 2.2 FUNCTION
  /** Minta izin -> cek status -> buka galeri -> cek apakah dibatalkan. */
  async pickFromGallery(): Promise<GalleryPickResult> {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== 'granted') return { type: 'denied', canAskAgain: permission.canAskAgain };

      const result: ImagePicker.ImagePickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (result.canceled) return { type: 'canceled' };

      return { type: 'picked', uri: result.assets[0].uri };
    } catch (error) {
      throw new Error('Galeri tidak dapat dibuka. Coba lagi.', { cause: error });
    }
  }

  /**
   * Simpan foto sebagai foto profil: dikecilkan, diunggah ke bucket avatars Supabase, lalu
   * dicatat di profiles.avatar_path. Foto yang sama tampil di LetCycle Web.
   */
  async save(user: AppUser, localUri: string): Promise<AppUser> {
    try {
      return await ProfileService.changeAvatar(user, localUri);
    } catch (error) {
      if (isAuthError(error)) throw error; // Pesannya sudah berbahasa Indonesia.
      throw new Error('Gagal menyimpan foto profil. Coba lagi.', { cause: error });
    }
  }
}

export const profilePhotoService = new ProfilePhotoService();
