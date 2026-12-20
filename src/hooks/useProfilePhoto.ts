/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.1 STATE
 *     2.2 FUNCTION
 *     2.3 RETURN
 */

// 1.1 IMPORT SECTION
import { router } from 'expo-router';
import { useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import { useImagePicker } from '@/hooks/useImagePicker';
import { profilePhotoService } from '@/services/ProfilePhotoService';

// 1.2 EXPORT FUNCTION
/**
 * Alur ganti foto profil di tab Account. Jalur kamera dan galeri berakhir di sumber data yang sama:
 * `user` pada AuthContext (lewat updateUser), sehingga avatar di Account dan Home ikut berubah.
 */
export function useProfilePhoto() {
  // 2.1 STATE
  const { user, updateUser } = useAuth();
  const { error: pickError, pickImage, clearError } = useImagePicker();
  const [isModalOpen, setIsModalOpen] = useState(false);
  /** Foto galeri yang sedang disimpan; langsung ditampilkan tanpa menunggu server. */
  const [pickedUri, setPickedUri] = useState<string | null>(null);
  const [saveError, setSaveError] = useState('');

  // 2.2 FUNCTION
  function openModal() {
    clearError();
    setSaveError('');
    setIsModalOpen(true);
  }

  function takePhoto() {
    router.push({ pathname: '/camera', params: { purpose: 'avatar' } });
  }

  async function pickFromGallery() {
    setSaveError('');
    try {
      if (!user) return;
      const uri = await pickImage();
      if (!uri) return; // Dibatalkan atau ditolak: foto profil tidak berubah.

      setPickedUri(uri);
      updateUser(await profilePhotoService.save(user, uri));
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Gagal mengganti foto profil. Coba lagi.');
    } finally {
      setPickedUri(null);
    }
  }

  // 2.3 RETURN
  return {
    isModalOpen,
    pickedUri,
    isSaving: pickedUri !== null,
    error: saveError || pickError,
    openModal,
    closeModal: () => setIsModalOpen(false),
    takePhoto,
    pickFromGallery,
  };
}
