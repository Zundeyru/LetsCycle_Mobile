import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useSegments } from 'expo-router';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, FontFamily, FontSize, MAX_FONT_SCALE } from '@/constants/theme';
import { useAppStore } from '@/store/appStore';

import { UnreadBadge } from './UnreadBadge';

import { navItems as tabs } from './navItems';

/** Tinggi tab bar tanpa safe area bawah; layar memakai `bottomInset` dari useResponsive agar konten tidak tertutup. */
export const TAB_BAR_HEIGHT = 76;

/** Tab bar datar di bawah untuk HP dan tablet: 5 tab biasa, tanpa tombol tengah. Desktop memakai SideNav. */
export function CustomTabBar() {
  const insets = useSafeAreaInsets();
  // Layar sempit (< 400 dp): label sedikit dikecilkan agar "Marketplace" muat utuh di 5 tab.
  const narrow = useWindowDimensions().width < 400;
  const segments = useSegments();
  const activeRoute = segments.slice(1)[0] ?? 'index';
  const unread = useAppStore((state) => state.unreadCount);

  return (
    <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: insets.bottom }]}>
      {tabs.map((tab) => {
        const selected = activeRoute === tab.route;
        const badge = tab.route === 'account' ? unread : 0;
        const color = selected ? Colors.primaryDark : Colors.textMuted;
        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            aria-selected={selected}
            accessibilityLabel={badge ? `${tab.label}, ${badge} notifikasi belum dibaca` : tab.label}
            key={tab.route}
            onPress={() => router.navigate(tab.href)}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
            <View>
              <MaterialCommunityIcons name={selected ? tab.activeIcon : tab.icon} size={24} color={color} />
              <UnreadBadge count={badge} style={styles.badge} />
            </View>
            <Text numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.label, narrow && styles.labelNarrow, { color }, selected && styles.activeLabel]}>
              {tab.label}
            </Text>
            <View style={[styles.indicator, selected && styles.indicatorActive]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  // flex 1: lima tab berbagi lebar rata; minHeight 76 > target sentuh 48.
  item: { flex: 1, minHeight: TAB_BAR_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 2, paddingTop: 6 },
  label: { fontFamily: FontFamily.medium, fontSize: FontSize.caption },
  labelNarrow: { fontSize: 11.5, letterSpacing: -0.2 },
  activeLabel: { fontFamily: FontFamily.semiBold },
  indicator: { width: 18, height: 3, marginTop: 3, borderRadius: 2, backgroundColor: 'transparent' },
  indicatorActive: { backgroundColor: Colors.primary },
  pressed: { opacity: 0.72 },
  badge: { position: 'absolute', top: -6, right: -12, backgroundColor: Colors.badge },
});
