/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT DEFAULT FUNCTION
 *     2.1 STATE
 *     2.2 FUNCTION
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PhotoSourceModal } from '@/components/account/PhotoSourceModal';
import { ProfileAvatar } from '@/components/account/ProfileAvatar';
import { Card } from '@/components/common/Card';
import { useAuth } from '@/context/AuthContext';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone } from '@/constants/theme';
import { useProfilePhoto } from '@/hooks/useProfilePhoto';
import { useQuery } from '@/hooks/useQuery';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { ProfileService } from '@/lib/supabase/profileService';
import { CourierService } from '@/lib/supabase/shipmentService';
import { UnreadBadge } from '@/components/navigation/UnreadBadge';
import { errorMessage } from '@/shared/errors';
import { useAppStore } from '@/store/appStore';

type IconName = 'shield-account-outline' | 'bell-outline' | 'storefront-outline' | 'receipt-text-outline' | 'cart-outline' | 'heart-outline' | 'map-marker-outline' | 'account-edit-outline' | 'cog-outline' | 'history' | 'help-circle-outline' | 'truck-delivery-outline';
type AccountLink = { label: string; icon: IconName; href?: Href; showUnread?: boolean };

/** Satu akun untuk membeli dan berjualan: toko dikelola lewat "Toko Saya" (tanpa tombol ganti mode). */
const shoppingLinks: AccountLink[] = [
  { label: 'Notifikasi', icon: 'bell-outline', href: '/notifications', showUnread: true },
  { label: 'Toko Saya', icon: 'storefront-outline', href: '/shop' },
  { label: 'Pesanan Saya', icon: 'receipt-text-outline', href: '/orders' },
  { label: 'Keranjang', icon: 'cart-outline', href: '/cart' },
  { label: 'Wishlist', icon: 'heart-outline', href: '/wishlist' },
  { label: 'Alamat Saya', icon: 'map-marker-outline', href: '/addresses' },
];

/** Hanya tampil untuk role admin (app_metadata.role); database tetap menolak non-admin. */
const adminLinks: AccountLink[] = [{ label: 'Panel Admin', icon: 'shield-account-outline', href: '/admin' }];
const courierLinks: AccountLink[] = [{ label: 'Mode Kurir', icon: 'truck-delivery-outline', href: '/courier' }];

const accountLinks: AccountLink[] = [
  { label: 'Edit Profil', icon: 'account-edit-outline', href: '/profile/edit' },
  { label: 'Pengaturan', icon: 'cog-outline', href: '/settings' },
  { label: 'Riwayat setoran', icon: 'history', href: '/(tabs)/deposits' },
  { label: 'Bantuan dan informasi', icon: 'help-circle-outline' },
];

function LinkList({ links }: { links: AccountLink[] }) {
  const unread = useAppStore((state) => state.unreadCount);
  return (
    <View style={styles.linkList}>
      {links.map((link) => {
        const href = link.href;
        return (
          <Pressable
            key={link.label}
            accessibilityRole={href ? 'link' : 'text'}
            disabled={!href}
            onPress={() => href && router.push(href)}
            style={({ pressed }) => pressed && styles.pressed}>
            <Card padded={false} style={styles.linkCard}>
              <View style={styles.linkIcon}>
                <MaterialCommunityIcons name={link.icon} size={20} color={Colors.primary} />
              </View>
              <Text style={styles.linkText}>{link.label}</Text>
              {link.showUnread && <UnreadBadge count={unread} />}
              {href ? <MaterialCommunityIcons name="chevron-right" size={20} color={Colors.chevron} /> : <Text style={styles.soon}>Segera</Text>}
            </Card>
          </Pressable>
        );
      })}
    </View>
  );
}

// 1.2 EXPORT DEFAULT FUNCTION
export default function AccountScreen() {
  // 2.1 STATE
  const { user, isAdmin, logout, updateUser } = useAuth();
  const photo = useProfilePhoto();
  const [logoutError, setLogoutError] = useState('');
  const [avatarError, setAvatarError] = useState('');
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const { bottomInset } = useResponsive();
  // Menu "Mode Kurir" hanya untuk kurir aktif (ditunjuk admin). Dicek ulang saat tab Akun dibuka lagi.
  const courier = useQuery(user ? `courier-active-${user.id}` : null, (signal) => CourierService.isActive(signal), 'Gagal memeriksa akun kurir.');
  useReloadOnRefocus(courier.reload);

  // 2.2 FUNCTION
  const removeAvatar = async () => {
    if (!user) return;
    setAvatarError('');
    setRemovingAvatar(true);
    try {
      updateUser(await ProfileService.removeAvatar(user));
    } catch (error) {
      setAvatarError(errorMessage(error, 'Gagal menghapus foto profil.'));
    } finally {
      setRemovingAvatar(false);
    }
  };

  const handleRemoveAvatar = () => {
    const message = 'Hapus foto profilmu?';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void removeAvatar();
      return;
    }
    Alert.alert('Foto profil', message, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => void removeAvatar() },
    ]);
  };

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await logout();
      // replace: layar Akun dikeluarkan dari riwayat. Setelah keluar, layar awal (Masuk / Daftar / Tamu) muncul lagi.
      router.replace('/(auth)/start');
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Tidak dapat keluar dari akun.');
    }
  };

  // 2.4 MAIN RENDER
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}>
        <Text style={styles.eyebrow}>AKUN LETCYCLE</Text>
        <Text style={styles.title}>Profil</Text>

        <Card style={styles.profile}>
          <ProfileAvatar previewUri={photo.pickedUri} disabled={!user || photo.isSaving} onPress={photo.openModal} />
          <View style={styles.profileCopy}>
            <Text style={styles.name}>{user?.name ?? 'Pengguna'}</Text>
            <Text style={styles.email}>{user?.email ?? 'Akun belum tersedia'}</Text>
            <View style={styles.member}>
              <MaterialCommunityIcons name="leaf" size={12} color={Colors.primary} />
              <Text style={styles.memberText}>Anggota LetCycle</Text>
            </View>
            {user?.avatarUrl ? (
              <Pressable accessibilityRole="button" hitSlop={6} disabled={removingAvatar} onPress={handleRemoveAvatar}>
                <Text style={styles.removeAvatar}>{removingAvatar ? 'Menghapus foto...' : 'Hapus foto profil'}</Text>
              </Pressable>
            ) : (
              <Text style={styles.avatarHint}>Ketuk foto untuk menggantinya</Text>
            )}
          </View>
        </Card>
        <PhotoSourceModal
          visible={photo.isModalOpen}
          onClose={photo.closeModal}
          onTakePhoto={photo.takePhoto}
          onPickFromGallery={() => void photo.pickFromGallery()}
        />
        {photo.isSaving && <Text style={styles.saving}>Menyimpan foto profil...</Text>}
        {photo.error ? <Text accessibilityRole="alert" style={styles.error}>{photo.error}</Text> : null}
        {avatarError ? <Text accessibilityRole="alert" style={styles.error}>{avatarError}</Text> : null}

        <Text style={styles.sectionTitle}>Belanja & toko</Text>
        <LinkList links={shoppingLinks} />

        {courier.data === true && (
          <>
            <Text style={styles.sectionTitle}>Kurir LetCycle</Text>
            <LinkList links={courierLinks} />
          </>
        )}

        {isAdmin && (
          <>
            <Text style={styles.sectionTitle}>Admin</Text>
            <LinkList links={adminLinks} />
          </>
        )}

        <Text style={styles.sectionTitle}>Pengaturan akun</Text>
        <LinkList links={accountLinks} />

        <Pressable
          accessibilityRole="button"
          onPress={() => void handleLogout()}
          style={({ pressed }) => [styles.logout, pressed && styles.pressed]}>
          <MaterialCommunityIcons name="logout" size={18} color={Colors.danger} />
          <Text style={styles.logoutText}>Keluar dari akun</Text>
        </Pressable>
        {logoutError ? <Text accessibilityRole="alert" style={styles.error}>{logoutError}</Text> : null}
        <Text style={styles.version}>LetCycle · Versi pembelajaran</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  content: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: Spacing.xl, paddingTop: Spacing.xl },
  eyebrow: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption, letterSpacing: 1.2 },
  title: { marginTop: Spacing.sm, marginBottom: Spacing.xl, color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.hero },
  profile: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  saving: { marginTop: Spacing.sm, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small },
  avatarHint: { marginTop: Spacing.xs, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  removeAvatar: { marginTop: Spacing.xs, color: Colors.danger, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  profileCopy: { flex: 1, gap: Spacing.xs },
  name: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  email: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small },
  member: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginTop: 3 },
  memberText: { color: Colors.primary, fontFamily: FontFamily.medium, fontSize: FontSize.caption },
  sectionTitle: { marginTop: Spacing.xxl, marginBottom: Spacing.md, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  linkList: { gap: Spacing.md },
  linkCard: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg },
  linkIcon: { width: 34, height: 34, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  linkText: { flex: 1, color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  soon: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  logout: { minHeight: 54, marginTop: Spacing.xxl, paddingHorizontal: Spacing.lg, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderRadius: Radius.sm, backgroundColor: Tone.danger.bg },
  logoutText: { color: Colors.danger, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  error: { marginTop: Spacing.sm, color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
  version: { marginTop: Spacing.xl, color: Colors.textMuted, fontFamily: FontFamily.body, fontSize: FontSize.caption, textAlign: 'center' },
  pressed: { opacity: 0.75 },
});
