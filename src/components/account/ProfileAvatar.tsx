/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { UserAvatar } from '@/components/common/UserAvatar';
import { Colors, Radius } from '@/constants/theme';

interface ProfileAvatarProps {
  /** Foto yang sedang disimpan; ditampilkan sementara sebelum server menjawab. */
  previewUri: string | null;
  disabled?: boolean;
  onPress(): void;
}

const SIZE = 64;

// 1.2 EXPORT FUNCTION
/** Foto profil bulat (atau inisial nama) dengan ikon kamera kecil di pojok. */
export function ProfileAvatar({ previewUri, disabled, onPress }: ProfileAvatarProps) {
  // 2.4 MAIN RENDER
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Ganti foto profil"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      {previewUri ? (
        <Image source={{ uri: previewUri }} style={styles.preview} contentFit="cover" />
      ) : (
        <UserAvatar size={SIZE} />
      )}
      <View style={styles.badge}>
        <MaterialCommunityIcons name="camera" size={13} color={Colors.surface} />
      </View>
    </Pressable>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  button: { borderRadius: Radius.pill },
  pressed: { opacity: 0.75 },
  preview: { width: SIZE, height: SIZE, borderRadius: Radius.pill, backgroundColor: Colors.lime },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderWidth: 2,
    borderColor: Colors.surface,
  },
});
