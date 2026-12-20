import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import type { AppUser } from '@/shared/types/auth';

/**
 * Tampilan panel admin hanya untuk role admin (app_metadata.role). Ini sekadar UI:
 * keamanan sebenarnya ada di database (RLS is_admin() & require_admin()), jadi non-admin tetap ditolak server.
 */
export function AdminGate({ children }: { children: (user: AppUser) => ReactNode }) {
  const { user, isAdmin } = useAuth();
  if (user && isAdmin) return children(user);
  return (
    <View style={styles.box}>
      <MaterialCommunityIcons name="shield-lock-outline" size={44} color={Colors.danger} />
      <Text style={styles.title}>Khusus admin</Text>
      <Text style={styles.text}>Halaman ini hanya untuk akun dengan peran admin.</Text>
      <Button onPress={() => router.replace('/(tabs)')}>Ke Beranda</Button>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: Spacing.md, padding: Spacing.xl, marginTop: Spacing.section },
  title: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  text: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body, textAlign: 'center' },
});
