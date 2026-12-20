import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { UserAvatar } from '@/components/common/UserAvatar';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';

import { homeStyles } from './homeStyles';

/** Sapaan sesuai jam lokal perangkat. */
export function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

interface HomeHeaderProps {
  /** Nama lengkap user; null = tamu. */
  name: string | null;
  unreadCount: number;
  maxWidth: number;
  onPressAvatar: () => void;
  onPressNotifications: () => void;
}

/**
 * Header gradien teal -> hijau (sama dengan navbar web). Padding bawah besar karena kartu
 * "Kontribusimu" ditumpuk di atasnya (margin atas negatif).
 */
export function HomeHeader({ name, unreadCount, maxWidth, onPressAvatar, onPressNotifications }: HomeHeaderProps) {
  const insets = useSafeAreaInsets();
  const isGuest = name === null;
  const nickname = name?.trim().split(/\s+/)[0] ?? '';

  return (
    <LinearGradient
      colors={[Colors.teal, Colors.primary]}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={[styles.header, { paddingTop: insets.top + 16 }]}>
      <View style={[styles.row, { maxWidth }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isGuest ? 'Buka akun' : 'Buka akun dan profil'}
          onPress={onPressAvatar}
          style={({ pressed }) => [styles.avatarRing, pressed && homeStyles.pressed]}>
          {isGuest ? (
            <View style={styles.guestAvatar}>
              <MaterialCommunityIcons name="account-outline" size={26} color={Colors.surface} />
            </View>
          ) : (
            <UserAvatar size={44} />
          )}
        </Pressable>

        <View style={styles.copy}>
          <Text style={styles.greeting}>{isGuest ? 'Selamat datang' : greeting()}</Text>
          <Text numberOfLines={1} style={styles.name}>
            {isGuest ? 'di LetCycle' : nickname}
          </Text>
        </View>

        {!isGuest && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Notifikasi, ${unreadCount} belum dibaca`}
            onPress={onPressNotifications}
            style={({ pressed }) => [styles.bell, pressed && homeStyles.pressed]}>
            <MaterialCommunityIcons name="bell-outline" size={22} color={Colors.surface} />
            {unreadCount > 0 && <View style={styles.dot} />}
          </Pressable>
        )}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.lg, paddingBottom: 92 },
  row: { width: '100%', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  avatarRing: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  guestAvatar: { width: 44, height: 44, borderRadius: Radius.xl, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  copy: { flex: 1 },
  greeting: { color: Colors.onDarkMuted, fontFamily: FontFamily.body, fontSize: FontSize.small },
  name: { color: Colors.surface, fontFamily: FontFamily.semiBold, fontSize: FontSize.heading, lineHeight: 26 },
  bell: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  dot: { position: 'absolute', top: 9, right: 10, width: 9, height: 9, borderRadius: 5, backgroundColor: Colors.accent },
});
