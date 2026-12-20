import { AuthError } from '@/shared/errors';

export interface ProfileInput {
  name: string;
  username: string;
  phone: string;
}

/** Sama dengan constraint profiles di supabase/setup.sql. */
export const ProfileValidator = {
  validate(input: ProfileInput): { name: string; username: string; phone: string | null } {
    const name = input.name.trim();
    if (name.length < 1 || name.length > 100) throw new AuthError('Nama 1–100 karakter.', 'VALIDATION');
    if (/[\u0000-\u001f\u007f<>]/.test(name)) throw new AuthError('Nama mengandung karakter yang tidak diizinkan.', 'VALIDATION');
    const username = input.username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
      throw new AuthError('Username 3–30 karakter: huruf kecil, angka, atau garis bawah (_).', 'VALIDATION');
    }
    const phone = input.phone.trim();
    if (phone && !/^\+?[0-9 -]{8,20}$/.test(phone)) throw new AuthError('Nomor HP hanya angka, spasi, atau -, 8–20 karakter.', 'VALIDATION');
    return { name, username, phone: phone || null };
  },
};
