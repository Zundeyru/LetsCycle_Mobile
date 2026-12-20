import type { User } from '@supabase/supabase-js';

import { AuthError } from '@/shared/errors';
import type { AppUser, RegisterResult } from '@/shared/types/auth';
import { StorageBuckets, type ProfileRow, type UserRole } from '@/shared/types/supabase';
import { AuthValidator } from '@/shared/validators/authValidator';

import { supabase } from './client';
import { translateAuthError, translateDatabaseError } from './errors';

export const SUSPENDED_MESSAGE = 'Akun Anda sedang ditangguhkan admin. Hubungi admin LetCycle untuk informasi lebih lanjut.';

/** URL publik sebuah file di bucket publik (avatars, product-images, news-images). */
export function publicUrl(bucket: string, path: string | null): string | null {
  return path ? supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl : null;
}

function toAppUser(authUser: User, profile: ProfileRow | null): AppUser {
  const role: UserRole = authUser.app_metadata?.role === 'admin' ? 'admin' : 'user';
  return {
    id: authUser.id,
    email: authUser.email ?? '',
    name: profile?.full_name ?? String(authUser.user_metadata?.full_name ?? 'Pengguna LetCycle'),
    username: profile?.username ?? null,
    phone: profile?.phone ?? null,
    avatarPath: profile?.avatar_path ?? null,
    avatarUrl: publicUrl(StorageBuckets.avatars, profile?.avatar_path ?? null),
    role,
    status: profile?.status === 'suspended' ? 'suspended' : 'active',
    shopName: profile?.shop_name ?? null,
    shopCity: profile?.shop_city ?? null,
    shopDescription: profile?.shop_description ?? '',
    shopActive: profile?.shop_active ?? false,
    createdAt: profile?.created_at ?? authUser.created_at,
  };
}

/**
 * Autentikasi lewat Supabase Auth (sama dengan web: Dashboard/src/services/AuthService.js).
 * Akun yang dibuat di web bisa masuk di mobile dan sebaliknya.
 */
export const AuthService = {
  async login(email: string, password: string): Promise<AppUser> {
    const body = AuthValidator.validateLogin({ email, password });
    const { data, error } = await supabase.auth.signInWithPassword(body);
    if (error) throw translateAuthError(error);

    const user = await this.loadUser(data.user);
    if (user.status === 'suspended') {
      await this.logout();
      throw new AuthError(SUSPENDED_MESSAGE, 'SUSPENDED');
    }
    return user;
  },

  async register(name: string, email: string, password: string, confirmation: string): Promise<RegisterResult> {
    const body = AuthValidator.validateRegistration({ name, email, password, confirmation });
    const { data, error } = await supabase.auth.signUp({
      email: body.email,
      password: body.password,
      // Trigger database (handle_new_user) menyalin full_name ke tabel profiles.
      options: { data: { full_name: body.name } },
    });
    if (error) throw translateAuthError(error);

    // Saat konfirmasi email aktif, email yang sudah terdaftar dibalas user palsu tanpa identities.
    if (Array.isArray(data.user?.identities) && data.user.identities.length === 0) {
      throw new AuthError('Email sudah terdaftar. Silakan masuk.', 'EMAIL_TAKEN');
    }
    return { needsEmailConfirmation: data.session === null };
  },

  /** Keluar dari perangkat ini: refresh token dicabut dan sesi lokal (SecureStore) dihapus. */
  async logout(): Promise<void> {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    // Sesi yang memang sudah tidak berlaku tetap dianggap berhasil keluar.
    if (error && error.status !== 401 && error.status !== 403) throw translateAuthError(error);
  },

  /** Sesi tersimpan di perangkat (tanpa request ke server bila token masih berlaku). */
  async currentAuthUser(): Promise<User | null> {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw translateAuthError(error);
    return data.session?.user ?? null;
  },

  /** Profil lengkap milik sendiri (termasuk nomor HP) lewat RPC get_my_profile. */
  async loadUser(authUser: User): Promise<AppUser> {
    const { data, error } = await supabase.rpc('get_my_profile').maybeSingle<ProfileRow>();
    if (error) throw translateDatabaseError(error);
    return toAppUser(authUser, data);
  },
};
