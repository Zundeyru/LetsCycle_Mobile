/**
 * Ongkir per kg (rumus di database: shipping_breakdown). File ini hanya untuk TAMPILAN di form produk dan
 * penjelasan "Kenapa segini?" di checkout; angka ongkir yang ditagih selalu berasal dari database.
 */

/** Kemasan standar di form produk (cm). "Ukuran sendiri" = isi panjang/lebar/tinggi manual. */
export const PACKAGE_PRESETS = [
  { key: 'small', label: 'Kecil', lengthCm: 20, widthCm: 15, heightCm: 10 },
  { key: 'medium', label: 'Sedang', lengthCm: 30, widthCm: 20, heightCm: 15 },
  { key: 'large', label: 'Besar', lengthCm: 40, widthCm: 30, heightCm: 30 },
] as const;

export type PackageKey = (typeof PACKAGE_PRESETS)[number]['key'] | 'custom';

export function presetFor(lengthCm: string, widthCm: string, heightCm: string): PackageKey {
  const match = PACKAGE_PRESETS.find(
    (preset) => String(preset.lengthCm) === lengthCm.trim() && String(preset.widthCm) === widthCm.trim() && String(preset.heightCm) === heightCm.trim(),
  );
  return match ? match.key : 'custom';
}

export interface ChargeableWeight {
  actualKg: number;
  volumeKg: number;
  billableKg: number;
  /** Dasar penghitungan: berat timbangan atau berat volume. */
  basis: 'actual' | 'volume';
}

/** Sama dengan database: max(timbangan, p×l×t÷pembagi), dibulatkan ke atas, minimal 1 kg. */
export function chargeableWeight(weightGram: number | null, dims: { lengthCm: number; widthCm: number; heightCm: number } | null, divisor: number): ChargeableWeight {
  const actualKg = (weightGram ?? 0) / 1000;
  const volumeKg = dims ? (dims.lengthCm * dims.widthCm * dims.heightCm) / divisor : 0;
  const billableKg = Math.max(1, Math.ceil(Math.max(actualKg, volumeKg) - 1e-9));
  return { actualKg, volumeKg, billableKg, basis: volumeKg > actualKg ? 'volume' : 'actual' };
}

export const kgText = (value: number) => `${value.toLocaleString('id-ID', { maximumFractionDigits: 2 })} kg`;
