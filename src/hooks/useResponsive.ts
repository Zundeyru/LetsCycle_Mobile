import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';

/**
 * Batas lebar layar (dp). Week 14:
 * - compact  < 360  : HP kecil (±320–359 dp)
 * - regular  360–599: HP biasa sampai HP besar (±430 dp)
 * - tablet   >= 600 : tablet portrait (±800 dp)
 * - desktop  >= 1024: browser lebar (web) — sidebar menggantikan tab bar bawah.
 */
export const Breakpoints = {
  regular: 360,
  tablet: 600,
  desktop: 1024,
} as const;

export type SizeClass = 'compact' | 'regular' | 'tablet' | 'desktop';

/** Tinggi tab bar bawah tanpa safe area (lihat CustomTabBar). */
const TAB_BAR_HEIGHT = 76;

/** Lebar item grid untuk flexWrap + gap 12, per jumlah kolom. */
const gridWidths = { 1: '100%', 2: '48%', 3: '31.5%', 4: '23.5%' } as const;
export type GridColumns = keyof typeof gridWidths;

/**
 * Ukuran layar saat ini dan turunan tata letaknya. Dipanggil ulang otomatis saat jendela browser
 * diubah ukurannya atau perangkat diputar (useWindowDimensions).
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDesktop = width >= Breakpoints.desktop;
  const isTablet = width >= Breakpoints.tablet;
  const isCompact = width < Breakpoints.regular;
  const sizeClass: SizeClass = isDesktop ? 'desktop' : isTablet ? 'tablet' : isCompact ? 'compact' : 'regular';

  return {
    width,
    height,
    sizeClass,
    isCompact,
    isTablet,
    isDesktop,
    isLandscape: width > height,
    /** Lebar maksimum konten: 520 HP, 720 tablet, 1120 web lebar — di tablet konten tidak melebar penuh. */
    contentMaxWidth: isDesktop ? 1120 : isTablet ? 720 : 520,
    /** Padding samping layar: 12 HP kecil, 16 HP, 24 tablet ke atas. */
    horizontalPadding: isCompact ? Spacing.md : isTablet ? Spacing.xl : Spacing.lg,
    /** Kolom grid produk: 2 di HP, 3 di tablet, 4 di web lebar. */
    gridColumns: (isDesktop ? 4 : isTablet ? 3 : 2) as GridColumns,
    /** Ruang bawah konten agar tidak tertutup tab bar (+ safe area gesture bar). Desktop: tanpa tab bar bawah. */
    bottomInset: isDesktop ? Spacing.section : TAB_BAR_HEIGHT + insets.bottom + Spacing.xl,
    /** Pilih jumlah kolom grid sesuai ukuran layar. */
    columns(phone: GridColumns, tablet: GridColumns, desktop: GridColumns): GridColumns {
      return isDesktop ? desktop : isTablet ? tablet : phone;
    },
    gridItemWidth(columnCount: GridColumns) {
      return gridWidths[columnCount];
    },
  };
}
