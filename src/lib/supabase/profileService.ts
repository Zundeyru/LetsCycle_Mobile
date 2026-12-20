import type { AppUser } from '@/shared/types/auth';
import { AuthError } from '@/shared/errors';
import { StorageBuckets } from '@/shared/types/supabase';
import { ProfileValidator, type ProfileInput } from '@/shared/validators/profileValidator';

import { AuthService } from './authService';
import { supabase } from './client';
import { translateDatabaseError } from './errors';
import { StorageService } from './storageService';

async function reloadUser(): Promise<AppUser> {
  const authUser = await AuthService.currentAuthUser();
  if (!authUser) throw translateDatabaseError({ code: 'PGRST301' });
  return AuthService.loadUser(authUser);
}

async function setAvatarPath(userId: string, avatarPath: string | null): Promise<void> {
  const { error } = await supabase.from('profiles').update({ avatar_path: avatarPath }).eq('id', userId);
  if (error) throw translateDatabaseError(error);
}

/** Profil pengguna di tabel profiles (sama dengan web: Dashboard/src/services/ProfileService.js). */
export const ProfileService = {
  /**
   * Ganti avatar: unggah file baru -> simpan path di profiles.avatar_path -> hapus file lama.
   * Bila penyimpanan ke tabel gagal, file baru dihapus lagi agar tidak jadi file yatim.
   */
  async changeAvatar(user: AppUser, localUri: string): Promise<AppUser> {
    // Nama file "avatar-<waktu>" sama dengan web; berubah setiap ganti, jadi cache gambar ikut segar.
    const path = await StorageService.uploadImage(StorageBuckets.avatars, `${user.id}/avatar-${Date.now()}.jpg`, localUri);
    try {
      await setAvatarPath(user.id, path);
    } catch (error) {
      await StorageService.remove(StorageBuckets.avatars, [path]).catch(() => undefined);
      throw error;
    }
    if (user.avatarPath && user.avatarPath !== path) {
      await StorageService.remove(StorageBuckets.avatars, [user.avatarPath]).catch(() => undefined);
    }
    return reloadUser();
  },

  /** Edit Profil: nama, username (unik), nomor HP. Mengembalikan profil terbaru. */
  async update(userId: string, input: ProfileInput): Promise<AppUser> {
    const body = ProfileValidator.validate(input);
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: body.name, username: body.username, phone: body.phone })
      .eq('id', userId);
    if (error?.code === '23505') throw new AuthError('Username sudah dipakai. Coba yang lain.', 'CONFLICT');
    if (error) throw translateDatabaseError(error);
    return reloadUser();
  },

  async removeAvatar(user: AppUser): Promise<AppUser> {
    await setAvatarPath(user.id, null);
    if (user.avatarPath) await StorageService.remove(StorageBuckets.avatars, [user.avatarPath]).catch(() => undefined);
    return reloadUser();
  },
};
