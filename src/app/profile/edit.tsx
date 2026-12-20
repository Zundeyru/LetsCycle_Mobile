import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PhotoSourceModal } from '@/components/account/PhotoSourceModal';
import { ProfileAvatar } from '@/components/account/ProfileAvatar';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontFamily, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useProfilePhoto } from '@/hooks/useProfilePhoto';
import { useResponsive } from '@/hooks/useResponsive';
import { ProfileService } from '@/lib/supabase/profileService';
import { showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';
import { ProfileValidator } from '@/shared/validators/profileValidator';

/**
 * Edit Profil (demo Week 12): setelah disimpan, profil baru dimasukkan ke AuthContext (global),
 * sehingga nama langsung berubah di Beranda, Akun, dan Toko Saya tanpa memuat ulang.
 */
export default function EditProfileScreen() {
  const { user, updateUser } = useAuth();
  const { contentMaxWidth } = useResponsive();
  const photo = useProfilePhoto();
  const [name, setName] = useState(user?.name ?? '');
  const [username, setUsername] = useState(user?.username ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!user) return null; // Route guard mengarahkan tamu ke login.

  const save = async () => {
    setError('');
    try {
      ProfileValidator.validate({ name, username, phone });
    } catch (validationError) {
      setError(errorMessage(validationError, 'Data profil belum valid.'));
      return;
    }
    setSaving(true);
    try {
      updateUser(await ProfileService.update(user.id, { name, username, phone }));
      showMessage('Tersimpan', 'Profil diperbarui.');
      if (router.canGoBack()) router.back();
    } catch (saveError) {
      setError(errorMessage(saveError, 'Gagal menyimpan profil.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Edit Profil" fallbackHref="/(tabs)/account" />
      <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]} keyboardShouldPersistTaps="handled">
        <View style={styles.avatarRow}>
          <ProfileAvatar previewUri={photo.pickedUri} disabled={photo.isSaving} onPress={photo.openModal} />
          <View style={styles.flex}>
            <Text style={styles.avatarTitle}>Foto profil</Text>
            <Text style={styles.hint}>{photo.isSaving ? 'Menyimpan foto...' : 'Ketuk foto untuk mengganti (kamera/galeri).'}</Text>
          </View>
        </View>
        {photo.error ? <Text accessibilityRole="alert" style={styles.error}>{photo.error}</Text> : null}
        <PhotoSourceModal
          visible={photo.isModalOpen}
          onClose={photo.closeModal}
          onTakePhoto={photo.takePhoto}
          onPickFromGallery={() => void photo.pickFromGallery()}
        />

        <View style={styles.card}>
          <Input label="Nama lengkap" value={name} onChangeText={setName} autoCapitalize="words" maxLength={100} />
          <Input
            label="Username"
            value={username}
            onChangeText={(text) => setUsername(text.toLowerCase())}
            autoCorrect={false}
            maxLength={30}
            placeholder="huruf kecil, angka, _"
          />
          <Input label="Nomor HP (opsional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={20} />
          <Text style={styles.hint}>Email: {user.email} (tidak bisa diubah di sini). Nomor HP tidak ditampilkan ke publik.</Text>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <Button loading={saving} onPress={() => void save()}>
            Simpan Profil
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  avatarTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: 15 },
  card: { gap: Spacing.md, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  hint: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: 13, lineHeight: 19 },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: 13 },
});
