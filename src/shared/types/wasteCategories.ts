/** Kategori sampah + harga per kg dari tabel waste_categories (sama dengan web). */
export interface WasteCategoryDto {
  id: number;
  name: string;
  /** Rupiah per kg. */
  pricePerKg: number;
  description: string;
}
