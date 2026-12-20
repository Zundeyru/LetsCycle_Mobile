import { File } from 'expo-file-system';

/** Isi file lokal (file://) sebagai byte, untuk diunggah ke Supabase Storage. */
export async function readFileBytes(uri: string): Promise<Uint8Array> {
  return new File(uri).bytes();
}

/** Hapus file sementara (mis. hasil kompres). Galat diabaikan: file cache dibersihkan sistem. */
export function deleteTempFile(uri: string) {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Tidak penting bila gagal.
  }
}
