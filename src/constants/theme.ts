import { Platform } from 'react-native';

/**
 * SATU sumber design token LetCycle (Week 14), disamakan dengan versi web.
 * Layar & komponen memakai token ini, bukan angka/warna yang ditulis langsung.
 * Panduan pemakaian: README bagian Panduan UI.
 */
export const Colors = {
  primary: '#3A7D44',
  primaryDark: '#2F6A38',
  primaryLight: '#E8F0E2',
  /** Latar lembut hijau (kotak ikon, placeholder gambar). Sama dengan primaryLight. */
  primarySoft: '#E8F0E2',
  teal: '#174A4A',
  /** Alias lama dari teal (judul & latar gelap). */
  forest: '#174A4A',
  accent: '#A7C957',
  /** Alias lama dari accent. */
  lime: '#A7C957',
  background: '#F5F7F2',
  surface: '#FFFFFF',
  text: '#263238',
  textSecondary: '#5B6661',
  textMuted: '#6B7470',
  /** Alias lama dari textMuted. */
  secondaryText: '#6B7470',
  /** Teks lembut di atas latar gelap (header gradien, kartu ringkasan teal). */
  onDarkMuted: '#C9DDD4',
  border: '#E1E8DC',
  /** Badge angka (kontras teks putih >= 4.5:1). */
  badge: '#C2410C',
  danger: '#B54747',
  /** Status "Tutup" pada jam buka TPS. */
  closed: '#9A3412',
  /** Bintang rating. */
  star: '#E0A526',
  orange: '#E78B4A',
  /** Ikon panah di baris menu (Akun). */
  chevron: '#94A39A',
} as const;

/** Nada status (latar / teks) — sama dengan web. Dipakai StatusChip, badge pesanan/produk, banner. */
export const Tone = {
  success: { bg: '#E1F0DC', fg: '#1F5A2B' },
  process: { bg: '#DFEFF3', fg: '#0F4F5C' },
  warning: { bg: '#FFEFCF', fg: '#7A4B00' },
  danger: { bg: '#F6E2DE', fg: '#8A2B1E' },
  draft: { bg: '#ECEFEA', fg: '#4A5550' },
} as const;
export type ToneName = keyof typeof Tone;

/** Warna chip status setoran (dipertahankan untuk kode lama; sumbernya Tone). */
export const StatusColors = {
  completed: { background: Tone.success.bg, text: Tone.success.fg },
  scheduled: { background: Tone.warning.bg, text: Tone.warning.fg },
  cancelled: { background: Tone.danger.bg, text: Tone.danger.fg },
} as const;

export const FontFamily = {
  body: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semiBold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
  heading: 'PlayfairDisplay_700Bold',
} as const;

/**
 * Skala tipografi: 12 keterangan (minimum), 13 isi kecil, 14 isi, 16 judul kartu,
 * 19 judul bagian, 24 judul layar, 29 judul besar.
 */
export const FontSize = {
  caption: 12,
  small: 13,
  body: 14,
  title: 16,
  heading: 19,
  display: 24,
  hero: 29,
} as const;

/** Skala jarak: 4, 8, 12, 16, 20, 24, 32 (+ 40 antarbagian layar lebar). */
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  lgPlus: 20,
  xl: 24,
  xxl: 32,
  section: 40,
} as const;

/** Skala radius: 8, 12, 16, 20, 22, pill. */
export const Radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 22,
  pill: 999,
} as const;

/** Bayangan lintas platform: iOS/web memakai shadow*, Android memakai elevation. */
export const Shadow = {
  sm: Platform.select({
    android: { elevation: 2 },
    default: { shadowColor: '#1E3C31', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6 },
  }),
  md: Platform.select({
    android: { elevation: 6 },
    default: { shadowColor: '#1E3C31', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.12, shadowRadius: 20 },
  }),
} as const;

/** Batas pembesaran teks sistem untuk label sempit (tab bar, chip, badge) agar tidak terpotong. */
export const MAX_FONT_SCALE = { tight: 1.3, normal: 1.4 } as const;
