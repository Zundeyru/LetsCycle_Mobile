import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, Radius } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

interface UserAvatarProps {
  size: number;
}

/** Foto profil user yang sedang login (bucket publik avatars); jatuh ke inisial nama bila belum ada / gagal dimuat. */
export function UserAvatar({ size }: UserAvatarProps) {
  const { user } = useAuth();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const dimension = { width: size, height: size };

  if (user?.avatarUrl && failedUrl !== user.avatarUrl) {
    return (
      <Image
        // Nama file avatar berubah setiap diganti, jadi cache aman dipakai.
        source={{ uri: user.avatarUrl, cacheKey: user.avatarPath ?? user.avatarUrl }}
        style={[styles.avatar, dimension]}
        contentFit="cover"
        transition={150}
        accessibilityLabel="Foto profil"
        onError={() => setFailedUrl(user.avatarUrl)}
      />
    );
  }

  return (
    <View style={[styles.avatar, styles.fallback, dimension]}>
      <Text style={[styles.initial, { fontSize: Math.round(size * 0.42) }]}>
        {user?.name.charAt(0).toUpperCase() ?? '?'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { borderRadius: Radius.pill, backgroundColor: Colors.lime },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: Colors.forest, fontFamily: FontFamily.semiBold },
});
