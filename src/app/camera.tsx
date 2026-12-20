/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT DEFAULT FUNCTION
 *     2.1 STATE
 *     2.2 FUNCTION
 *     2.3 CONDITIONAL RENDERING
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { CameraView } from 'expo-camera';
import type { FlashMode } from 'expo-camera';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CameraPermissionView } from '@/components/camera/CameraPermissionView';
import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCameraCapture } from '@/hooks/useCameraCapture';
import type { CameraPurpose } from '@/hooks/useCameraCapture';

// `/camera` = foto sampah, `/camera?purpose=avatar` = ganti foto profil.
const flashIcons: Record<FlashMode, keyof typeof MaterialCommunityIcons.glyphMap> = {
  off: 'flash-off',
  auto: 'flash-auto',
  on: 'flash',
  screen: 'flash',
};

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)');
}

// 1.2 EXPORT DEFAULT FUNCTION
export default function CameraScreen() {
  // 2.1 STATE
  const params = useLocalSearchParams<{ purpose?: string }>();
  const purpose: CameraPurpose = params.purpose === 'avatar' ? 'avatar' : 'waste';
  const isAvatar = purpose === 'avatar';

  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  // 2.2 FUNCTION
  // Logic izin, jepret, dan penyimpanan ada di hooks/useCameraCapture.ts.
  const {
    cameraRef,
    permission,
    facing,
    flash,
    isReady,
    isCapturing,
    photo,
    isSaving,
    error,
    askPermission,
    takePicture,
    retake,
    toggleFacing,
    cycleFlash,
    confirmPhoto,
    markReady,
    reportMountError,
  } = useCameraCapture(purpose, close);

  // 2.3 CONDITIONAL RENDERING
  // Urutan: belum login (foto profil) -> izin loading -> minta izin -> pratinjau -> CameraView.
  // Foto profil hanya untuk user yang sudah masuk; jangan minta izin kamera dulu.
  if (isAvatar && !user) {
    return (
      <View style={styles.center}>
        <Text style={styles.gateTitle}>Masuk untuk mengganti foto profil</Text>
        <View style={styles.gateActions}>
          <Button onPress={() => router.replace('/(auth)/login')}>Masuk</Button>
          <Button variant="outline" onPress={close}>
            Kembali
          </Button>
        </View>
      </View>
    );
  }

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <CameraPermissionView
        canAskAgain={permission.canAskAgain}
        description={isAvatar ? 'LetCycle memakai kamera untuk mengambil foto profilmu.' : undefined}
        error={error}
        onRequest={() => void askPermission()}
        onClose={close}
      />
    );
  }

  if (photo) {
    return (
      <View style={styles.container}>
        <Image
          source={{ uri: photo.uri }}
          style={StyleSheet.absoluteFill}
          contentFit={isAvatar ? 'cover' : 'contain'}
        />
        {isAvatar && <AvatarGuide />}
        <View style={[styles.previewPanel, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <View style={styles.previewActions}>
            <Button
              variant="light"
              style={styles.previewButton}
              disabled={isSaving}
              onPress={retake}>
              Ulangi
            </Button>
            <Button style={styles.previewButton} loading={isSaving} onPress={() => void confirmPhoto()}>
              {isAvatar ? 'Gunakan Foto' : 'Pakai untuk Setoran'}
            </Button>
          </View>
        </View>
      </View>
    );
  }

  // 2.4 MAIN RENDER
  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing={facing}
        flash={flash}
        mode="picture"
        onCameraReady={markReady}
        onMountError={({ message }) => reportMountError(message)}
      />
      {isAvatar && <AvatarGuide />}

      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.sm }]}>
        <IconButton icon="close" label="Tutup kamera" onPress={close} />
        {facing === 'back' && (
          <IconButton
            icon={flashIcons[flash]}
            label={`Flash: ${flash}`}
            onPress={cycleFlash}
          />
        )}
      </View>

      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.sm }]}>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Text style={styles.hint}>
          {isAvatar ? 'Posisikan wajahmu di dalam lingkaran' : 'Posisikan sampah di tengah bingkai'}
        </Text>
        <View style={styles.controls}>
          <View style={styles.sideSlot} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ambil foto"
            disabled={!isReady || isCapturing}
            onPress={() => void takePicture()}
            style={({ pressed }) => [styles.shutter, (pressed || isCapturing) && styles.shutterPressed]}>
            {isCapturing ? <ActivityIndicator color={Colors.primary} /> : <View style={styles.shutterInner} />}
          </Pressable>
          <View style={styles.sideSlot}>
            <IconButton
              icon="camera-flip-outline"
              label="Ganti kamera"
              onPress={toggleFacing}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

/** Lingkaran panduan: area tengah ini yang tampil sebagai foto profil (crop "cover"). */
function AvatarGuide() {
  return (
    <View pointerEvents="none" style={styles.guideWrapper}>
      <View style={styles.guideCircle} />
    </View>
  );
}

interface IconButtonProps {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  onPress(): void;
}

function IconButton({ icon, label, onPress }: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.iconPressed]}>
      <MaterialCommunityIcons name={icon} size={22} color="#fff" />
    </Pressable>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  camera: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    padding: Spacing.xl,
    backgroundColor: Colors.background,
  },
  gateTitle: { color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.display, textAlign: 'center' },
  gateActions: { width: '100%', maxWidth: 360, gap: Spacing.md },
  guideWrapper: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' },
  guideCircle: {
    width: 260,
    height: 260,
    borderRadius: Radius.pill,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.9)',
    borderStyle: 'dashed',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.lg,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  hint: { color: 'rgba(255,255,255,0.85)', fontFamily: FontFamily.medium, fontSize: FontSize.caption },
  error: {
    color: '#fff',
    fontFamily: FontFamily.medium,
    fontSize: FontSize.caption,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
    backgroundColor: Colors.danger,
  },
  controls: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
  },
  sideSlot: { width: 46, alignItems: 'center' },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: Radius.pill,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterPressed: { opacity: 0.7 },
  shutterInner: { width: 60, height: 60, borderRadius: Radius.pill, backgroundColor: '#fff' },
  iconButton: {
    width: 46,
    height: 46,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  iconPressed: { opacity: 0.7 },
  previewPanel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  previewActions: { width: '100%', flexDirection: 'row', justifyContent: 'center', gap: Spacing.md },
  previewButton: { flex: 1, maxWidth: 200 },
});
