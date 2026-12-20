import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PhotoSourceModal } from '@/components/account/PhotoSourceModal';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { openAppSettings } from '@/lib/device/openSettings';
import { pickFromLibrary, takePhoto, type PickPhotosResult } from '@/lib/media/pickPhotos';
import type { ProductPhoto } from '@/shared/types/shop';
import { ShopLimits } from '@/shared/validators/shopValidator';
import { logger } from '@/lib/logger';

interface ProductPhotosFieldProps {
  photos: ProductPhoto[];
  onChange(photos: ProductPhoto[]): void;
  disabled?: boolean;
}

const photoUri = (photo: ProductPhoto) => (photo.kind === 'existing' ? photo.url : photo.uri);

/** Maks. 5 foto dari kamera/galeri. Foto pertama = foto utama (tampil di katalog). */
export function ProductPhotosField({ photos, onChange, disabled }: ProductPhotosFieldProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [error, setError] = useState('');
  const remaining = ShopLimits.maxPhotos - photos.length;

  const handle = (result: PickPhotosResult) => {
    if (result.type === 'picked') onChange([...photos, ...result.uris.slice(0, remaining).map((uri) => ({ kind: 'new' as const, uri }))]);
    if (result.type === 'denied') {
      const message = 'Izin kamera/galeri diperlukan untuk menambah foto produk.';
      setError(message);
      if (Platform.OS !== 'web' && !result.canAskAgain) {
        Alert.alert('Izin ditolak', message, [
          { text: 'Batal', style: 'cancel' },
          { text: 'Buka Pengaturan', onPress: () => void openAppSettings() },
        ]);
      }
    }
  };

  const run = async (action: () => Promise<PickPhotosResult>) => {
    setError('');
    try {
      handle(await action());
    } catch (pickError) {
      logger.warn('Foto tidak dapat dipilih:', pickError);
      setError('Kamera/galeri tidak dapat dibuka. Coba lagi.');
    }
  };

  const move = (index: number) => {
    const next = [...photos];
    const [photo] = next.splice(index, 1);
    onChange([photo, ...next]);
  };

  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        Foto produk ({photos.length}/{ShopLimits.maxPhotos})
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {photos.map((photo, index) => (
          <View key={photoUri(photo)} style={styles.tile}>
            <Image source={photoUri(photo)} style={styles.image} contentFit="cover" accessibilityLabel={`Foto produk ${index + 1}`} />
            {index === 0 ? (
              <Text style={styles.main}>Utama</Text>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Jadikan foto ${index + 1} foto utama`}
                disabled={disabled}
                onPress={() => move(index)}
                style={styles.makeMain}>
                <Text style={styles.makeMainText}>Jadikan utama</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Hapus foto ${index + 1}`}
              disabled={disabled}
              hitSlop={6}
              onPress={() => onChange(photos.filter((_, position) => position !== index))}
              style={styles.remove}>
              <MaterialCommunityIcons name="close" size={16} color={Colors.surface} />
            </Pressable>
          </View>
        ))}
        {remaining > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tambah foto produk"
            disabled={disabled}
            onPress={() => (Platform.OS === 'web' ? void run(() => pickFromLibrary(remaining)) : setSheetOpen(true))}
            style={[styles.tile, styles.add]}>
            <MaterialCommunityIcons name="camera-plus-outline" size={28} color={Colors.primary} />
            <Text style={styles.addText}>Tambah</Text>
          </Pressable>
        )}
      </ScrollView>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <PhotoSourceModal
        title="Tambah foto produk"
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onTakePhoto={() => void run(takePhoto)}
        onPickFromGallery={() => void run(() => pickFromLibrary(remaining))}
      />
    </View>
  );
}

const TILE = 104;
const styles = StyleSheet.create({
  field: { gap: Spacing.sm },
  label: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  row: { gap: Spacing.sm },
  tile: { width: TILE, height: TILE, borderRadius: Radius.sm, overflow: 'hidden', backgroundColor: Colors.primaryLight },
  image: { width: '100%', height: '100%' },
  main: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingVertical: 2, backgroundColor: Colors.forest, color: Colors.surface, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption, textAlign: 'center' },
  makeMain: { position: 'absolute', left: 0, right: 0, bottom: 0, minHeight: 28, justifyContent: 'center', backgroundColor: 'rgba(23,74,74,0.75)' },
  makeMainText: { color: Colors.surface, fontFamily: FontFamily.medium, fontSize: FontSize.caption, textAlign: 'center' },
  remove: { position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  add: { alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.primary, backgroundColor: Colors.surface },
  addText: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
});
