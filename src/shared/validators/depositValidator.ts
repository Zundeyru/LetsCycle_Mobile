import { AuthError } from '@/shared/errors';
import type { CreateDepositRequest } from '@/shared/types/deposits';

/** Sama dengan constraint tabel deposits di migrasi Supabase. */
export const DepositLimits = {
  minWeightKg: 0.1,
  maxWeightKg: 500,
  noteMax: 300,
} as const;

/** Umpan balik cepat sebelum request; database tetap memvalidasi ulang (constraint + trigger). */
export class DepositValidator {
  static validateCreate(input: Partial<Record<keyof CreateDepositRequest, unknown>>): CreateDepositRequest {
    const categoryId = typeof input.categoryId === 'number' ? input.categoryId : Number.NaN;
    if (!Number.isInteger(categoryId) || categoryId <= 0) throw new AuthError('Pilih kategori sampah.', 'VALIDATION');

    const weightKg = typeof input.weightKg === 'number' ? input.weightKg : Number.NaN;
    if (!Number.isFinite(weightKg) || weightKg < DepositLimits.minWeightKg || weightKg > DepositLimits.maxWeightKg) {
      throw new AuthError(
        `Berat harus antara ${DepositLimits.minWeightKg} dan ${DepositLimits.maxWeightKg} kg.`,
        'VALIDATION',
      );
    }

    let note: string | undefined;
    if (input.note !== undefined && input.note !== null) {
      if (typeof input.note !== 'string') throw new AuthError('Catatan tidak valid.', 'VALIDATION');
      note = input.note.trim();
      if (note.length > DepositLimits.noteMax) {
        throw new AuthError(`Catatan maksimal ${DepositLimits.noteMax} karakter.`, 'VALIDATION');
      }
    }

    const tpsLocationId = typeof input.tpsLocationId === 'number' ? input.tpsLocationId : null;

    // Dibulatkan ke 0,01 kg sesuai kolom numeric(6,2).
    return { categoryId, weightKg: Math.round(weightKg * 100) / 100, tpsLocationId, note: note || undefined };
  }
}
