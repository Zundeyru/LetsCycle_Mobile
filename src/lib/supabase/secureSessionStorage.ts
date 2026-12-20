import * as SecureStore from 'expo-secure-store';

/**
 * Penyimpanan sesi Supabase di SecureStore (iOS Keychain / Android Keystore), materi Week 3.
 *
 * Sesi Supabase (access token + refresh token + data user) biasanya lebih dari 2 KB, sedangkan
 * satu nilai SecureStore sebaiknya tidak melebihi ~2 KB. Karena itu nilainya dipecah menjadi
 * beberapa bagian: `<key>.count` menyimpan jumlah bagian, `<key>.0`, `<key>.1`, ... isinya.
 */
const CHUNK_SIZE = 1800;
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

/** Kunci SecureStore hanya boleh huruf, angka, ".", "-", "_". */
function safeKey(key: string): string {
  return key.replace(/[^A-Za-z0-9._-]/g, '_');
}

async function readCount(key: string): Promise<number> {
  const raw = await SecureStore.getItemAsync(`${key}.count`, options);
  const count = Number(raw);
  return Number.isInteger(count) && count > 0 ? count : 0;
}

async function removeChunks(key: string, from: number, to: number): Promise<void> {
  for (let index = from; index < to; index++) {
    await SecureStore.deleteItemAsync(`${key}.${index}`, options);
  }
}

export const secureSessionStorage = {
  async getItem(rawKey: string): Promise<string | null> {
    const key = safeKey(rawKey);
    const count = await readCount(key);
    if (count === 0) return null;

    const chunks: string[] = [];
    for (let index = 0; index < count; index++) {
      const chunk = await SecureStore.getItemAsync(`${key}.${index}`, options);
      // Bagian hilang/rusak: anggap tidak ada sesi daripada mengembalikan JSON setengah jadi.
      if (chunk === null) return null;
      chunks.push(chunk);
    }
    return chunks.join('');
  },

  async setItem(rawKey: string, value: string): Promise<void> {
    const key = safeKey(rawKey);
    const previousCount = await readCount(key);
    const chunkCount = Math.max(1, Math.ceil(value.length / CHUNK_SIZE));

    for (let index = 0; index < chunkCount; index++) {
      await SecureStore.setItemAsync(`${key}.${index}`, value.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE), options);
    }
    await SecureStore.setItemAsync(`${key}.count`, String(chunkCount), options);
    // Sesi baru lebih pendek dari sebelumnya: buang bagian lama yang tersisa.
    await removeChunks(key, chunkCount, previousCount);
  },

  async removeItem(rawKey: string): Promise<void> {
    const key = safeKey(rawKey);
    const count = await readCount(key);
    await removeChunks(key, 0, count);
    await SecureStore.deleteItemAsync(`${key}.count`, options);
  },
};
