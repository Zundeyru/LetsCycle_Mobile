import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useSegments } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UserAvatar } from '@/components/common/UserAvatar';
import { AppStrings } from '@/constants/strings';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useAppStore } from '@/store/appStore';

import { navItems } from './navItems';
import { UnreadBadge } from './UnreadBadge';

/** Navigasi samping untuk layar lebar (desktop, laptop, Mac, tablet landscape besar). */
export function SideNav() {
  const segments = useSegments();
  const activeRoute = segments.slice(1)[0] ?? 'index';
  const unread = useAppStore((state) => state.unreadCount);
  const { user } = useAuth();

  return (
    <View style={styles.sidebar} role="navigation">
      <View style={styles.brand}>
        <View style={styles.logo}>
          <MaterialCommunityIcons name="recycle" size={22} color={Colors.surface} />
        </View>
        <Text style={styles.brandName}>{AppStrings.appName}</Text>
      </View>

      <View style={styles.items} role="tablist">
        {navItems.map((item) => (
          <SideNavItem
            key={item.route}
            label={item.label}
            icon={activeRoute === item.route ? item.activeIcon : item.icon}
            selected={activeRoute === item.route}
            onPress={() => router.navigate(item.href)}
            badge={item.route === 'account' ? unread : 0}
          />
        ))}
      </View>

      <View style={styles.footer}>
        {user ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Akun ${user.name}`}
            onPress={() => router.navigate('/(tabs)/account')}
            style={styles.userCard}>
            <UserAvatar size={38} />
            <View style={styles.userCopy}>
              <Text numberOfLines={1} style={styles.userName}>{user.name}</Text>
              <Text numberOfLines={1} style={styles.userEmail}>{user.email}</Text>
            </View>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(auth)/login')}
            style={({ pressed }) => [styles.loginButton, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="login" size={18} color={Colors.surface} />
            <Text style={styles.loginText}>Masuk</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

interface SideNavItemProps {
  label: string;
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  selected: boolean;
  badge: number;
  onPress(): void;
}

function SideNavItem({ label, icon, selected, badge, onPress }: SideNavItemProps) {
  // Efek hover untuk mouse (web/desktop); di layar sentuh tidak berpengaruh.
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      accessibilityRole="tab"
      aria-selected={selected}
      accessibilityLabel={badge ? `${label}, ${badge} notifikasi belum dibaca` : label}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.item,
        hovered && styles.itemHovered,
        selected && styles.itemSelected,
        pressed && styles.pressed,
      ]}>
      <MaterialCommunityIcons name={icon} size={22} color={selected ? Colors.primary : Colors.secondaryText} />
      <Text style={[styles.itemLabel, selected && styles.itemLabelSelected]}>{label}</Text>
      <UnreadBadge count={badge} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: 248,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xl,
    gap: Spacing.xl,
    borderRightWidth: 1,
    borderRightColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.sm },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
  },
  brandName: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.heading },
  items: { gap: Spacing.xs },
  item: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.sm,
  },
  itemHovered: { backgroundColor: Colors.background },
  itemSelected: { backgroundColor: Colors.primaryLight },
  itemLabel: { flex: 1, color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.title },
  itemLabelSelected: { color: Colors.primary, fontFamily: FontFamily.semiBold },
  footer: { marginTop: 'auto' },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.sm,
    backgroundColor: Colors.background,
  },
  userCopy: { flex: 1 },
  userName: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  userEmail: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  loginButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
  },
  loginText: { color: Colors.surface, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  pressed: { opacity: 0.75 },
});
