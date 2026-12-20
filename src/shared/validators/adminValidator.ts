import { AuthError } from '@/shared/errors';
import type { TpsInput } from '@/shared/types/admin';
import type { NewsInput } from '@/shared/types/news';

const length = (value: string, min: number, max: number, field: string) => {
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) throw new AuthError(`${field} harus ${min}–${max} karakter.`, 'VALIDATION');
  return trimmed;
};

/** Slug unik dari judul: "Bank Sampah Baru!" -> "bank-sampah-baru-lx3k2". */
export function slugify(title: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
  return `${base || 'berita'}-${Date.now().toString(36)}`;
}

/** Batas sama dengan constraint tabel news & tps_locations (supabase/setup.sql + migrasi mobile). */
export const AdminValidator = {
  news(input: NewsInput) {
    // Urut sesuai form (judul -> ringkasan -> isi) agar pesan galat menunjuk kolom paling atas.
    const title = length(input.title, 5, 150, 'Judul');
    const excerpt = input.excerpt.trim();
    if (excerpt.length > 300) throw new AuthError('Ringkasan maksimal 300 karakter.', 'VALIDATION');
    const content = input.content.trim();
    if (content.length < 20) throw new AuthError('Isi berita minimal 20 karakter.', 'VALIDATION');
    return { title, excerpt, content, status: input.publish ? ('published' as const) : ('draft' as const) };
  },

  tps(input: TpsInput) {
    const latitude = Number(input.latitude.replace(',', '.'));
    const longitude = Number(input.longitude.replace(',', '.'));
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new AuthError('Latitude harus angka -90 sampai 90.', 'VALIDATION');
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new AuthError('Longitude harus angka -180 sampai 180.', 'VALIDATION');
    }
    const phone = input.phone.trim();
    if (phone && !/^\+?[0-9 -]{8,20}$/.test(phone)) throw new AuthError('Nomor telepon hanya angka, spasi, atau -, 8–20 karakter.', 'VALIDATION');
    const openHours = input.openHours.trim();
    if (openHours.length > 100) throw new AuthError('Jam buka maksimal 100 karakter.', 'VALIDATION');
    const radius = Number(input.geofenceRadiusM);
    if (!Number.isInteger(radius) || radius < 50 || radius > 5000) throw new AuthError('Radius pengingat 50–5000 meter.', 'VALIDATION');
    return {
      name: length(input.name, 3, 120, 'Nama'),
      type: input.type,
      address: length(input.address, 5, 300, 'Alamat'),
      city: length(input.city || 'Malang', 2, 60, 'Kota'),
      phone: phone || null,
      // numeric(9,6): 6 angka di belakang koma.
      lat: Math.round(latitude * 1e6) / 1e6,
      lng: Math.round(longitude * 1e6) / 1e6,
      open_hours: openHours,
      accepted_waste: input.acceptedWaste
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 20),
      geofence_radius_m: radius,
      is_active: input.isActive,
    };
  },
};
