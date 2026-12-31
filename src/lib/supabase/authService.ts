import type { User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';

import { AuthError } from '@/shared/errors';
import type { AppUser, RegisterResult } from '@/shared/types/auth';
import { StorageBuckets, type ProfileRow, type UserRole } from '@/shared/types/supabase';
import { AuthValidator } from '@/shared/validators/authValidator';

import { supabase } from './client';
import { translateAuthError, translateDatabaseError } from './errors';

export const SUSPENDED_MESSAGE = 'Akun Anda sedang ditangguhkan admin. Hubungi admin LetCycle untuk informasi lebih lanjut.';

/**
 * Alamat tujuan tautan di email konfirmasi (cadangan bila pengguna tidak mengetik kode).
 * Build: `letcycle://welcome`; Expo Go: `exp://<ip>:8081/--/welcome`; web: `<origin>/welcome`.
 * Alamat ini WAJIB ada di Supabase > Authentication > URL Configuration > Redirect URLs (README bagian Email konfirmasi);
 * kalau tidak, Supabase memakai Site URL (dulu `http://127.0.0.1:3000` -> ERR_CONNECTION_REFUSED di HP).
 */
export function emailRedirectUrl(): string {
  return Linking.createURL('/welcome');
}

/** Parameter dari tautan Supabase: bisa di fragmen (#access_token=…) atau query (?code=… / ?error_code=…). */
function linkParams(url: string): URLSearchParams {
  const params = new URLSearchParams();
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash.includes('?') ? beforeHash.slice(beforeHash.indexOf('?') + 1) : '';
  for (const part of [query, hash]) new URLSearchParams(part).forEach((value, key) => params.set(key, value));
  return params;
}

/** Apakah URL ini tautan konfirmasi/autentikasi dari Supabase (bukan deep link biasa). */
export function isAuthLink(url: string): boolean {
  const params = linkParams(url);
  return params.has('access_token') || params.has('error_code') || (params.has('code') && params.has('type'));
}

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
      options: { data: { full_name: body.name }, emailRedirectTo: emailRedirectUrl() },
    });
    if (error) throw translateAuthError(error);

    // Saat konfirmasi email aktif, email yang sudah terdaftar dibalas user palsu tanpa identities.
    if (Array.isArray(data.user?.identities) && data.user.identities.length === 0) {
      throw new AuthError('Email sudah terdaftar. Silakan masuk.', 'EMAIL_TAKEN');
    }
    return { needsEmailConfirmation: data.session === null };
  },

  /**
   * Konfirmasi pendaftaran dengan kode di email (`{{ .Token }}`). Sesuai dokumentasi supabase-js,
   * type untuk OTP email adalah 'email'. Berhasil -> Supabase langsung membuat sesi.
   */
  async verifySignupCode(email: string, code: string): Promise<AppUser> {
    const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
    if (error) throw translateAuthError(error);
    if (!data.user) throw new AuthError('Kode tidak dapat diverifikasi. Coba lagi.', 'SERVER');
    return this.loadUser(data.user);
  },

  /** Kirim ulang email konfirmasi (kode + tautan cadangan). */
  async resendSignupCode(email: string): Promise<void> {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: emailRedirectUrl() },
    });
    if (error) throw translateAuthError(error);
  },

  /**
   * Tautan konfirmasi dibuka -> buat sesi dari isi tautan. Token TIDAK pernah ditulis ke log.
   * Alur implicit (bawaan client): #access_token & #refresh_token -> setSession.
   * Alur PKCE: ?code= -> exchangeCodeForSession. Tautan kedaluwarsa/terpakai: #error_code=otp_expired.
   */
  async sessionFromLink(url: string): Promise<AppUser> {
    const params = linkParams(url);
    const errorCode = params.get('error_code');
    if (errorCode) {
      throw new AuthError(
        errorCode === 'otp_expired'
          ? 'Tautan konfirmasi sudah kedaluwarsa atau sudah dipakai. Masuk lagi untuk meminta kode baru.'
          : 'Tautan konfirmasi tidak valid. Masuk lagi untuk meminta kode baru.',
        'VALIDATION',
      );
    }
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    const code = params.get('code');
    const result = accessToken && refreshToken
      ? await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
      : code
        ? await supabase.auth.exchangeCodeForSession(code)
        : null;
    if (!result) throw new AuthError('Tautan konfirmasi tidak lengkap. Masuk lagi untuk meminta kode baru.', 'VALIDATION');
    if (result.error) throw translateAuthError(result.error);
    if (!result.data.user) throw new AuthError('Tautan konfirmasi tidak dapat diproses.', 'SERVER');
    return this.loadUser(result.data.user);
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
