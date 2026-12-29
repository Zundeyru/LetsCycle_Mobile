import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';

/**
 * Simpan gambar QRIS ke galeri (Android/iOS): unduh ke cache lalu masukkan ke galeri.
 * Izin yang diminta hanya "tulis foto" (tidak membaca galeri).
 */
export async function saveQrImage(url: string, orderCode: string): Promise<'saved' | 'denied' | 'opened'> {
  const permission = await requestPermissionsAsync(true, ['photo']);
  if (!permission.granted) return 'denied';
  const target = new File(Paths.cache, `qris-${orderCode.replace(/[^A-Za-z0-9-]/g, '')}.png`);
  const file = await File.downloadFileAsync(url, target, { idempotent: true });
  await Asset.create(file.uri);
  return 'saved';
}
