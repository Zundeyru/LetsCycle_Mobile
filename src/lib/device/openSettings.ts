/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 */

// 1.1 IMPORT SECTION
import { Linking } from 'react-native';

import { logger } from '@/lib/logger';

// 1.2 EXPORT FUNCTION
/** Buka halaman Pengaturan aplikasi (Android/iOS), dipakai saat izin sudah ditolak permanen. */
export async function openAppSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch (error) {
    logger.warn('Pengaturan tidak dapat dibuka:', error);
  }
}
