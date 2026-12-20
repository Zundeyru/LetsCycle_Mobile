import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';

interface ScreenHeaderProps {
  title: string;
  /** Tujuan bila tidak ada riwayat (mis. halaman dibuka langsung dari URL/notifikasi). */
  fallbackHref?: Href;
  right?: ReactNode;
}

/** Header layar stack: tombol kembali (44 px) + judul. */
export function ScreenHeader({ title, fallbackHref = '/(tabs)', right }: ScreenHeaderProps) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Kembali"
        hitSlop={6}
        onPress={() => (router.canGoBack() ? router.back() : router.replace(fallbackHref))}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="arrow-left" size={24} color={Colors.forest} />
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
        {title}
      </Text>
      {right ?? <View style={styles.placeholder} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.background,
  },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill },
  pressed: { backgroundColor: Colors.primaryLight },
  title: { flex: 1, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.heading },
  placeholder: { width: 44 },
});
