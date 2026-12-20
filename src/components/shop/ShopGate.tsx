import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import type { AppUser } from '@/shared/types/auth';

/**
 * Fitur kelola toko hanya untuk akun yang sudah membuka toko (shop_active).
 * Bukan "mode penjual": user yang belum punya toko diarahkan ke Toko Saya untuk membukanya.
 */
export function ShopGate({ children }: { children: (user: AppUser) => ReactNode }) {
  const { user } = useAuth();
  if (user?.shopActive) return children(user);
  return (
    <View style={styles.box}>
      <MaterialCommunityIcons name="storefront-outline" size={44} color={Colors.primary} />
      <Text style={styles.title}>Toko belum aktif</Text>
      <Text style={styles.text}>Buka tokomu dulu di menu Toko Saya untuk mengelola produk, pesanan, dan saldo.</Text>
      <Button onPress={() => router.replace('/shop')}>Ke Toko Saya</Button>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: Spacing.md, padding: Spacing.xl, marginTop: Spacing.section },
  title: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  text: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 20, textAlign: 'center' },
});
