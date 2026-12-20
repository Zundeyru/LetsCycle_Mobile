import * as Crypto from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { deleteTempFile, readFileBytes } from '@/lib/files/readFileBytes';
import { AuthError } from '@/shared/errors';

import { supabase } from './client';
import { translateStorageError } from './errors';

/** Sama dengan batas bucket di setup.sql (2 MB, hanya gambar). */
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
/** Sisi terpanjang foto setelah dikecilkan; cukup tajam untuk layar HP, jauh lebih kecil dari foto kamera. */
const MAX_IMAGE_SIDE = 1080;
const JPEG_QUALITY = 0.7;

export interface PreparedImage {
  bytes: Uint8Array;
  contentType: 'image/jpeg';
  width: number;
  height: number;
}

/** Memastikan isi file benar-benar JPEG (magic bytes), bukan hanya dari nama file. */
function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/**
 * Kecilkan + kompres foto sebelum diunggah (Week 13: optimasi data & gambar). Foto kamera 12 MP
 * (~3-5 MB) menjadi ~150-400 KB, sehingga upload lebih cepat dan muat di batas bucket 2 MB.
 * Objek native (ImageRef/konteks) dilepas setelah dipakai agar memori tidak bocor.
 */
export async function prepareImage(localUri: string): Promise<PreparedImage> {
  const original = await ImageManipulator.manipulate(localUri).renderAsync();
  const { width, height } = original;
  const longest = Math.max(width, height);

  let savedUri: string;
  let size = { width, height };
  if (longest > MAX_IMAGE_SIDE) {
    original.release();
    const context = ImageManipulator.manipulate(localUri);
    // Kedua sisi dihitung sendiri (rasio tetap). Mengirim height/width null gagal di web
    // (IndexSizeError: source height is zero or not a number) untuk foto > 1080 px.
    const scale = MAX_IMAGE_SIDE / longest;
    context.resize({ width: Math.round(width * scale), height: Math.round(height * scale) });
    const resized = await context.renderAsync();
    const saved = await resized.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
    savedUri = saved.uri;
    size = { width: saved.width, height: saved.height };
    resized.release();
    context.release();
  } else {
    const saved = await original.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
    savedUri = saved.uri;
    original.release();
  }

  try {
    const bytes = await readFileBytes(savedUri);
    if (!isJpeg(bytes)) throw new AuthError('Format foto tidak dikenali.', 'UNSUPPORTED_MEDIA_TYPE');
    if (bytes.length > MAX_UPLOAD_BYTES) throw new AuthError('Ukuran foto maksimal 2 MB.', 'PAYLOAD_TOO_LARGE');
    return { bytes, contentType: 'image/jpeg', ...size };
  } finally {
    deleteTempFile(savedUri);
  }
}

/** Path "<user_id>/<prefix><uuid>.jpg": RLS Storage hanya mengizinkan folder milik sendiri. */
export function buildImagePath(userId: string, prefix = ''): string {
  return `${userId}/${prefix}${Crypto.randomUUID()}.jpg`;
}

export const StorageService = {
  /** Kecilkan foto lokal lalu unggah. Mengembalikan path yang tersimpan. */
  async uploadImage(bucket: string, path: string, localUri: string): Promise<string> {
    const image = await prepareImage(localUri);
    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(path, image.bytes, { contentType: image.contentType, upsert: false });
    if (error) throw translateStorageError(error);
    return data.path;
  },

  async remove(bucket: string, paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    const { error } = await supabase.storage.from(bucket).remove(paths);
    if (error) throw translateStorageError(error);
  },

  /** Daftar file di folder milik user (bucket privat), terbaru dulu. */
  async list(bucket: string, folder: string) {
    const { data, error } = await supabase.storage
      .from(bucket)
      .list(folder, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } });
    if (error) throw translateStorageError(error);
    return data.filter((item) => item.id !== null); // buang entri folder
  },

  /** URL sementara (bucket privat), berlaku `expiresIn` detik. */
  async signedUrls(bucket: string, paths: string[], expiresIn = 3600): Promise<Record<string, string>> {
    if (paths.length === 0) return {};
    const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paths, expiresIn);
    if (error) throw translateStorageError(error);
    const entries: [string, string][] = [];
    for (const item of data) if (item.path && item.signedUrl) entries.push([item.path, item.signedUrl]);
    return Object.fromEntries(entries);
  },
};
