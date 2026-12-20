import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useSegments } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, FontFamily, Radius, Spacing } from '@/constants/theme';
import { useAppStore } from '@/store/appStore';

import { UnreadBadge } from './UnreadBadge';

import { navItems as tabs } from './navItems';

/** Tab bar mengambang di bawah, untuk HP dan tablet. Desktop memakai SideNav. */
export function CustomTabBar() {
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const activeRoute = segments.slice(1)[0] ?? 'index';
  const unread = useAppStore((state) => state.unreadCount);

  return (
    <View style={styles.wrapper}>
      <View style={[styles.bar, { marginBottom: Math.max(insets.bottom, Spacing.sm) }]}>
        {tabs.map((tab) => {
          const selected = activeRoute === tab.route;
          const badge = tab.route === 'account' ? unread : 0;
          return (
            <Pressable
              accessibilityRole="tab"
              aria-selected={selected}
              accessibilityLabel={badge ? `${tab.label}, ${badge} notifikasi belum dibaca` : tab.label}
              key={tab.route}
              onPress={() => router.navigate(tab.href)}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
              <MaterialCommunityIcons
                name={selected ? tab.activeIcon : tab.icon}
                size={21}
                color={selected ? Colors.primary : '#84918A'}
              />
              <Text style={[styles.label, selected && styles.activeLabel]}>{tab.label}</Text>
              {selected && <View style={styles.activeDot} />}
              <UnreadBadge count={badge} style={styles.badge} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  bar: {
    width: '92%',
    maxWidth: 500,
    minHeight: 66,
    paddingHorizontal: Spacing.sm,
    paddingTop: 9,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderRadius: Radius.lg,
    backgroundColor: '#fff',
    shadowColor: '#1E3C31',
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 12,
  },
  // 5 tab: minWidth 56 agar tetap muat di layar sempit (~320 dp) dengan target sentuh >= 48.
  item: { minWidth: 56, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { color: '#84918A', fontFamily: FontFamily.medium, fontSize: 11 },
  activeLabel: { color: Colors.primary, fontFamily: FontFamily.semiBold },
  activeDot: { position: 'absolute', width: 4, height: 4, top: -6, borderRadius: 2, backgroundColor: Colors.lime },
  pressed: { opacity: 0.72 },
  badge: { position: 'absolute', top: -4, right: 4 },
});
