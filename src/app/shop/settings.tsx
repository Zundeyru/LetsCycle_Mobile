import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { ShopForm } from '@/components/shop/ShopForm';
import { ShopGate } from '@/components/shop/ShopGate';
import { KeyboardAware } from '@/components/common/KeyboardAware';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { ShopService } from '@/lib/supabase/shopService';
import { confirmAction, showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';

export default function ShopSettingsScreen() {
  const { refreshUser } = useAuth();
  const { contentMaxWidth } = useResponsive();
  const [closing, setClosing] = useState(false);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAware>
      <ScreenHeader title="Pengaturan Toko" fallbackHref="/shop" />
      <ShopGate>
        {(user) => (
          <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]} keyboardShouldPersistTaps="handled">
            <View style={styles.card}>
              <Text style={styles.title}>Data toko</Text>
              <ShopForm
                userId={user.id}
                initial={{ shopName: user.shopName ?? '', shopCity: user.shopCity ?? '', shopDescription: user.shopDescription ?? '' }}
                submitLabel="Simpan"
                onSubmit={async (input) => {
                  await ShopService.save(user.id, input, true);
                  await refreshUser();
                  showMessage('Tersimpan', 'Data toko diperbarui.');
                }}
              />
            </View>
            <View style={styles.card}>
              <Text style={styles.title}>Tutup toko sementara</Text>
              <Text style={styles.text}>
                Produk tidak bisa diubah dan saldo tidak bisa ditarik selama toko ditutup. Kamu tetap bisa belanja seperti biasa
                dan membuka toko lagi kapan saja.
              </Text>
              <Button
                variant="light"
                loading={closing}
                onPress={async () => {
                  if (!(await confirmAction('Tutup toko', 'Tutup tokomu sementara?', 'Tutup', true))) return;
                  setClosing(true);
                  try {
                    await ShopService.setActive(user.id, false);
                    await refreshUser();
                    router.replace('/shop');
                  } catch (error) {
                    showMessage('Gagal', errorMessage(error, 'Toko belum bisa ditutup.'));
                  } finally {
                    setClosing(false);
                  }
                }}>
                Tutup Toko
              </Button>
            </View>
          </ScrollView>
        )}
      </ShopGate>
      </KeyboardAware>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg },
  card: { gap: Spacing.md, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  title: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  text: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 20 },
});
