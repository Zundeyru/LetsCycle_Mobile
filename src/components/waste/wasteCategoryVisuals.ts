import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

export interface WasteCategoryVisual {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  color: string;
  tint: string;
}

const visuals: { match: RegExp; visual: WasteCategoryVisual }[] = [
  { match: /kertas|kardus/i, visual: { icon: 'newspaper-variant-outline', color: '#A96F45', tint: '#F6E9DB' } },
  { match: /plastik|pet|hdpe|botol/i, visual: { icon: 'bottle-soda-outline', color: '#328D91', tint: '#E0F0EC' } },
  { match: /logam|kaleng|besi|alumin/i, visual: { icon: 'archive-outline', color: '#C56E55', tint: '#F8E8E1' } },
  { match: /elektronik/i, visual: { icon: 'laptop', color: '#526A85', tint: '#E7ECF3' } },
  { match: /kaca|beling/i, visual: { icon: 'glass-fragile', color: '#4F7A8A', tint: '#E3EEF1' } },
];

const fallback: WasteCategoryVisual = { icon: 'recycle', color: '#3A7D44', tint: '#E8F0E2' };

/**
 * Ikon & warna kategori sampah. Kategorinya dikelola admin di tabel waste_categories (bisa
 * bertambah), jadi visualnya ditentukan dari nama, dengan ikon daur ulang sebagai cadangan.
 */
export function wasteCategoryVisual(name: string): WasteCategoryVisual {
  return visuals.find((entry) => entry.match.test(name))?.visual ?? fallback;
}
