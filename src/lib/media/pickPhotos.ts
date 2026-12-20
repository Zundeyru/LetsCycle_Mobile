import * as ImagePicker from 'expo-image-picker';

export type PickPhotosResult =
  | { type: 'denied'; canAskAgain: boolean }
  | { type: 'canceled' }
  | { type: 'picked'; uris: string[] };

/** Ambil satu foto dengan kamera (foto produk). */
export async function takePhoto(): Promise<PickPhotosResult> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (permission.status !== 'granted') return { type: 'denied', canAskAgain: permission.canAskAgain };
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
  return result.canceled ? { type: 'canceled' } : { type: 'picked', uris: result.assets.map((asset) => asset.uri) };
}

/** Pilih beberapa foto dari galeri sekaligus, maksimal `limit`. */
export async function pickFromLibrary(limit: number): Promise<PickPhotosResult> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (permission.status !== 'granted') return { type: 'denied', canAskAgain: permission.canAskAgain };
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    quality: 0.8,
  });
  return result.canceled ? { type: 'canceled' } : { type: 'picked', uris: result.assets.slice(0, limit).map((asset) => asset.uri) };
}
