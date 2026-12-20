import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { Href } from 'expo-router';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/**
 * Menu utama, dipakai tab bar bawah (HP/tablet) dan sidebar (desktop).
 * 5 tab biasa tanpa tombol tengah khusus. Ikon garis, sama saat aktif maupun tidak (warna yang berubah).
 */
export const navItems: { label: string; icon: IconName; activeIcon: IconName; href: Href; route: string }[] = [
  { label: 'Beranda', icon: 'home-outline', activeIcon: 'home-outline', href: '/(tabs)', route: 'index' },
  { label: 'Lokasi', icon: 'map-marker-outline', activeIcon: 'map-marker-outline', href: '/(tabs)/location', route: 'location' },
  { label: 'Marketplace', icon: 'shopping-outline', activeIcon: 'shopping-outline', href: '/(tabs)/marketplace', route: 'marketplace' },
  { label: 'Setoran', icon: 'recycle-variant', activeIcon: 'recycle-variant', href: '/(tabs)/deposits', route: 'deposits' },
  { label: 'Akun', icon: 'account-outline', activeIcon: 'account-outline', href: '/(tabs)/account', route: 'account' },
];
