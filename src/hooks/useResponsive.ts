import { useWindowDimensions } from 'react-native';

import { Spacing } from '@/constants/theme';

/** Batas lebar layar (dp/px). HP < tablet <= tablet < desktop <= desktop/Mac/laptop. */
export const Breakpoints = {
  tablet: 768,
  desktop: 1024,
} as const;

/** Lebar item grid untuk flexWrap + gap 12, per jumlah kolom. */
const gridWidths = { 1: '100%', 2: '48%', 3: '31.5%', 4: '23.5%' } as const;
export type GridColumns = keyof typeof gridWidths;

/**
 * Ukuran layar saat ini dan turunan tata letaknya. Dipanggil ulang otomatis saat jendela
 * browser diubah ukurannya atau perangkat diputar (useWindowDimensions).
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isTablet = width >= Breakpoints.tablet;
  const isDesktop = width >= Breakpoints.desktop;

  return {
    width,
    height,
    isTablet,
    isDesktop,
    isLandscape: width > height,
    /** Lebar maksimum konten utama agar baris teks tidak terlalu panjang di layar besar. */
    contentMaxWidth: isDesktop ? 1120 : isTablet ? 760 : 560,
    /** Ruang bawah konten: di HP perlu menyisakan tab bar mengambang, di desktop tidak ada tab bar bawah. */
    bottomInset: isDesktop ? Spacing.section : 125,
    /** Pilih jumlah kolom grid sesuai ukuran layar. */
    columns(phone: GridColumns, tablet: GridColumns, desktop: GridColumns): GridColumns {
      return isDesktop ? desktop : isTablet ? tablet : phone;
    },
    gridItemWidth(columnCount: GridColumns) {
      return gridWidths[columnCount];
    },
  };
}
