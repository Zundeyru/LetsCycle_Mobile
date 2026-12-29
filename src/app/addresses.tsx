import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { AddressForm } from '@/components/marketplace/AddressForm';
import { KeyboardAware } from '@/components/common/KeyboardAware';
import { Colors, FontFamily, FontSize, Radius, Spacing, MAX_FONT_SCALE } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { AddressService } from '@/lib/supabase/addressService';
import { confirmAction, showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';
import type { AddressDto } from '@/shared/types/marketplace';

/** Alamat pengiriman milik user (dipakai saat checkout). */
export default function AddressesScreen() {
  const { user } = useAuth();
  const { contentMaxWidth } = useResponsive();
  const addresses = useQuery(user ? `addresses-${user.id}` : null, AddressService.list, 'Gagal memuat alamat.');
  /** null = daftar; 'new' = tambah; AddressDto = ubah. */
  const [editing, setEditing] = useState<AddressDto | 'new' | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const list = addresses.data ?? [];

  const act = async (id: number, action: () => Promise<void>) => {
    setBusyId(id);
    try {
      await action();
      addresses.reload();
    } catch (error) {
      showMessage('Gagal', errorMessage(error, 'Coba lagi.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAware>
      <ScreenHeader title="Alamat Saya" fallbackHref="/(tabs)/account" />
      <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]} keyboardShouldPersistTaps="handled">
        {addresses.status === 'loading' ? (
          <ActivityIndicator size="large" color={Colors.primary} />
        ) : addresses.status === 'error' ? (
          <StateView status="error" message={addresses.error} onRetry={addresses.retry} />
        ) : editing ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{editing === 'new' ? 'Tambah alamat' : 'Ubah alamat'}</Text>
            <AddressForm
              initial={editing === 'new' ? undefined : editing}
              showDefaultToggle={list.length > 0 && !(editing !== 'new' && editing.isDefault)}
              onCancel={() => setEditing(null)}
              onSubmit={async (input) => {
                if (editing === 'new') await AddressService.create(input, list.length === 0);
                else await AddressService.update(editing.id, { ...input, isDefault: input.isDefault || editing.isDefault });
                setEditing(null);
                addresses.reload();
              }}
            />
          </View>
        ) : (
          <>
            {list.length === 0 && (
              <View style={styles.empty}>
                <MaterialCommunityIcons name="map-marker-plus-outline" size={44} color={Colors.primary} />
                <Text style={styles.emptyText}>Belum ada alamat. Tambahkan alamat untuk checkout.</Text>
              </View>
            )}
            {list.map((address) => (
              <View key={address.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>
                    {address.label} · {address.recipient}
                  </Text>
                  {address.isDefault && <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={styles.badge}>Utama</Text>}
                </View>
                <Text style={styles.text}>{address.phone}</Text>
                <Text style={styles.text}>
                  {address.fullAddress}, {address.city}
                </Text>
                {!address.cityCode ? (
                  <Text style={styles.needsCity}>Lengkapi kota: pilih kabupaten/kota dari daftar agar ongkir bisa dihitung.</Text>
                ) : !address.pin ? (
                  <Text style={styles.noPin}>Belum ada titik lokasi (dianjurkan untuk kurir).</Text>
                ) : null}
                <View style={styles.actions}>
                  <Pressable accessibilityRole="button" disabled={busyId !== null} onPress={() => setEditing(address)} style={styles.action}>
                    <Text style={styles.actionText}>Ubah</Text>
                  </Pressable>
                  {!address.isDefault && (
                    <Pressable
                      accessibilityRole="button"
                      disabled={busyId !== null}
                      onPress={() => void act(address.id, () => AddressService.setDefault(address.id))}
                      style={styles.action}>
                      <Text style={styles.actionText}>Jadikan utama</Text>
                    </Pressable>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Hapus alamat ${address.label}`}
                    disabled={busyId !== null}
                    onPress={async () => {
                      if (await confirmAction('Hapus alamat', `Hapus alamat "${address.label}"?`, 'Hapus', true)) {
                        await act(address.id, () => AddressService.remove(address.id));
                      }
                    }}
                    style={styles.action}>
                    <Text style={[styles.actionText, styles.danger]}>{busyId === address.id ? 'Memproses...' : 'Hapus'}</Text>
                  </Pressable>
                </View>
              </View>
            ))}
            <Button onPress={() => setEditing('new')}>Tambah Alamat</Button>
          </>
        )}
      </ScrollView>
      </KeyboardAware>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  needsCity: { color: Colors.closed, fontFamily: FontFamily.medium, fontSize: FontSize.caption, lineHeight: 17 },
  noPin: { color: Colors.textMuted, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  safeArea: { flex: 1, backgroundColor: Colors.background },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg },
  card: { gap: Spacing.sm, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  cardTitle: { flexShrink: 1, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.sm },
  badge: { paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.pill, overflow: 'hidden', backgroundColor: Colors.primaryLight, color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption },
  text: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.sm },
  actionText: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  danger: { color: Colors.danger },
  empty: { alignItems: 'center', gap: Spacing.md, padding: Spacing.xl },
  emptyText: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body, textAlign: 'center' },
});
