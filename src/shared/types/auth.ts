import type { UserRole } from '@/shared/types/supabase';

/**
 * Pengguna yang sedang masuk: gabungan akun Supabase Auth (email, role dari JWT) dan
 * baris tabel profiles (nama, avatar, toko). Sama dengan model User di LetCycle Web.
 */
export interface AppUser {
  id: string;
  email: string;
  name: string;
  username: string | null;
  phone: string | null;
  /** Path di bucket avatars, mis. "<user_id>/avatar-123.jpg". */
  avatarPath: string | null;
  /** URL publik avatar (bucket avatars bersifat publik), atau null. */
  avatarUrl: string | null;
  /** Dari app_metadata.role di JWT; hanya untuk tampilan, keamanan tetap di RLS. */
  role: UserRole;
  status: 'active' | 'suspended';
  shopName: string | null;
  shopCity: string | null;
  shopDescription: string;
  shopActive: boolean;
  createdAt: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  confirmation: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterResult {
  /** true bila project Supabase mewajibkan konfirmasi email sebelum bisa masuk. */
  needsEmailConfirmation: boolean;
}
