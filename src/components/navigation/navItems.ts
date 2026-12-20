import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { Href } from 'expo-router';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/** Menu utama, dipakai tab bar bawah (HP/tablet) dan sidebar (desktop). */
export const navItems: { label: string; icon: IconName; activeIcon: IconName; href: Href; route: string }[] = [
  { label: 'Home', icon: 'home-variant-outline', activeIcon: 'home-variant', href: '/(tabs)', route: 'index' },
  { label: 'Location', icon: 'map-marker-outline', activeIcon: 'map-marker', href: '/(tabs)/location', route: 'location' },
  { label: 'Marketplace', icon: 'shopping-outline', activeIcon: 'shopping', href: '/(tabs)/marketplace', route: 'marketplace' },
  { label: 'Setoran', icon: 'scale-balance', activeIcon: 'scale-balance', href: '/(tabs)/deposits', route: 'deposits' },
  { label: 'Account', icon: 'account-outline', activeIcon: 'account', href: '/(tabs)/account', route: 'account' },
];
