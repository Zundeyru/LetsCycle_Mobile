import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { IMAGE_PLACEHOLDER } from '@/constants/images';
import { Colors, FontFamily, Radius } from '@/constants/theme';

interface AvatarProps {
  /** Nama untuk inisial cadangan dan label aksesibilitas. */
  name: string;
  /** URL publik foto profil (bucket publik `avatars`); null = belum punya foto. */
  url: string | null;
  size: number;
}

/**
 * Foto profil SIAPA PUN (penjual, pembeli, penulis ulasan), dibaca dari profiles.avatar_path yang
 * terbuka untuk umum. Jatuh ke inisial nama bila belum ada foto atau gagal dimuat.
 */
export function Avatar({ name, url, size }: AvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const dimension = { width: size, height: size, borderRadius: size / 2 };

  if (url && failedUrl !== url) {
    return (
      <Image
        // Nama file avatar berubah setiap diganti, jadi cache aman dipakai.
        source={{ uri: url }}
        style={[styles.avatar, dimension]}
        contentFit="cover"
        cachePolicy="memory-disk"
        placeholder={IMAGE_PLACEHOLDER}
        transition={150}
        accessibilityLabel={`Foto profil ${name}`}
        onError={() => setFailedUrl(url)}
      />
    );
  }

  return (
    <View style={[styles.avatar, styles.fallback, dimension]} accessibilityLabel={`Inisial ${name}`}>
      <Text style={[styles.initial, { fontSize: Math.round(size * 0.42) }]}>{name.trim().charAt(0).toUpperCase() || '?'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { borderRadius: Radius.pill, backgroundColor: Colors.lime },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: Colors.forest, fontFamily: FontFamily.semiBold },
});
