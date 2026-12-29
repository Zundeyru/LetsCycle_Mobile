import * as Linking from 'expo-linking';

/** Web: galeri tidak tersedia, jadi gambar QR dibuka di tab baru agar bisa disimpan dari peramban. */
export async function saveQrImage(url: string, _orderCode: string): Promise<'saved' | 'denied' | 'opened'> {
  await Linking.openURL(url);
  return 'opened';
}
