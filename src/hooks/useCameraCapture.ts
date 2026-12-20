/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.1 STATE
 *     2.2 FUNCTION
 *     2.3 RETURN
 */

// 1.1 IMPORT SECTION
import { useCameraPermissions } from 'expo-camera';
import type { CameraCapturedPicture, CameraType, CameraView, FlashMode } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import { CapturedPhotoStore } from '@/lib/camera/capturedPhotoStore';
import { profilePhotoService } from '@/services/ProfilePhotoService';
import { errorMessage } from '@/shared/errors';

/** `avatar` = ganti foto profil, `waste` = foto bukti sampah untuk form Setoran. */
export type CameraPurpose = 'waste' | 'avatar';

const FLASH_CYCLE: FlashMode[] = ['off', 'auto', 'on'];

// 1.2 EXPORT FUNCTION
/** Logic layar kamera: izin, arah kamera, jepret, pratinjau, lalu pemakaian foto. */
export function useCameraCapture(purpose: CameraPurpose, onDone: () => void) {
  // 2.1 STATE
  const { user, updateUser } = useAuth();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>(purpose === 'avatar' ? 'front' : 'back');
  const [flash, setFlash] = useState<FlashMode>('off');
  const [isReady, setIsReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [photo, setPhoto] = useState<CameraCapturedPicture | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  // 2.2 FUNCTION
  async function askPermission() {
    setError('');
    try {
      await requestPermission();
    } catch {
      setError('Izin kamera tidak dapat diminta.');
    }
  }

  async function takePicture() {
    if (!cameraRef.current || !isReady || isCapturing) return;
    setError('');
    setIsCapturing(true);
    try {
      setPhoto(await cameraRef.current.takePictureAsync({ quality: 0.7 }));
    } catch {
      setError('Gagal mengambil foto. Coba lagi.');
    } finally {
      setIsCapturing(false);
    }
  }

  function retake() {
    setError('');
    setIsReady(false); // CameraView dipasang ulang; tunggu onCameraReady lagi.
    setPhoto(null);
  }

  // isReady tidak di-reset: di iOS onCameraReady tidak terpanggil lagi setelah facing berubah.
  function toggleFacing() {
    setFacing((current) => (current === 'back' ? 'front' : 'back'));
  }

  function cycleFlash() {
    setFlash((current) => FLASH_CYCLE[(FLASH_CYCLE.indexOf(current) + 1) % FLASH_CYCLE.length]);
  }

  async function confirmPhoto() {
    if (!photo || isSaving) return;
    setError('');

    if (purpose === 'waste') {
      // Foto sampah dipakai sebagai foto bukti di form Setoran (diunggah saat setoran dicatat).
      // Diserahkan lewat store di memori, bukan parameter URL (di web foto berupa data URI yang besar).
      CapturedPhotoStore.set({
        uri: photo.uri,
        width: photo.width,
        height: photo.height,
        takenAt: new Date().toISOString(),
      });
      router.replace('/(tabs)/deposits');
      return;
    }

    if (!user) return; // Mode avatar hanya terbuka untuk user yang sudah masuk.

    setIsSaving(true);
    try {
      updateUser(await profilePhotoService.save(user, photo.uri));
      onDone();
    } catch (saveError) {
      setError(errorMessage(saveError, 'Gagal mengganti foto profil. Coba lagi.'));
    } finally {
      setIsSaving(false);
    }
  }

  // 2.3 RETURN
  return {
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
    markReady: () => setIsReady(true),
    reportMountError: (message: string) => setError(message || 'Kamera tidak dapat dibuka.'),
  };
}
