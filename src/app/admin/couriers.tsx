import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminGate } from '@/components/admin/AdminGate';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { LIST_PERFORMANCE } from '@/constants/listPerformance';
import { Colors, FontFamily, FontSize, MAX_FONT_SCALE, Radius, Spacing } from '@/constants/theme';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { AdminCourierService } from '@/lib/supabase/adminService';
import { confirmAction, showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';
import type { AdminCourierDto } from '@/shared/types/shipments';

/** Kurir internal LetCycle: tanpa kata kunci tampil semua kurir; cari pengguna untuk menambah kurir baru. */
export default function AdminCouriersScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Kurir" fallbackHref="/admin" />
      <AdminGate>{() => <Couriers />}</AdminGate>
    </SafeAreaView>
  );
}

function Couriers() {
  const { contentMaxWidth } = useResponsive();
  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim());
  const list = useQuery(`admin-couriers-${search}`, (signal) => AdminCourierService.list(search, signal), 'Daftar kurir belum bisa dimuat.');
  const [busyId, setBusyId] = useState<string | null>(null);

  const toggle = async (item: AdminCourierDto) => {
    const activate = !item.isActive;
    const ok = await confirmAction(
      activate ? 'Jadikan kurir' : 'Nonaktifkan kurir',
      activate
        ? `${item.fullName} akan menerima notifikasi tugas jemput dan bisa membuka Mode Kurir.`
        : `${item.fullName} tidak lagi menerima tugas baru. Tugas yang sedang berjalan tidak bisa diperbarui olehnya.`,
      activate ? 'Aktifkan' : 'Nonaktifkan',
      !activate,
    );
    if (!ok) return;
    setBusyId(item.id);
    try {
      await AdminCourierService.setActive(item.id, activate);
      list.setData((rows) => rows?.map((row) => (row.id === item.id ? { ...row, isCourier: true, isActive: activate } : row)) ?? null);
    } catch (error) {
      showMessage('Gagal', errorMessage(error, 'Status kurir belum bisa diubah.'));
    } finally {
      setBusyId(null);
    }
  };

  const renderItem = ({ item }: { item: AdminCourierDto }) => (
    <View style={styles.row}>
      <View style={styles.rowTop}>
        <View style={styles.flex}>
          <Text style={styles.name}>{item.fullName}</Text>
          <Text style={styles.meta}>{item.email}</Text>
          {item.isCourier ? <Text style={styles.meta}>{item.tasksDone} paket terkirim</Text> : null}
          {item.status === 'suspended' ? <Text style={[styles.meta, styles.danger]}>Akun ditangguhkan: tidak bisa menerima tugas.</Text> : null}
        </View>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.badge, item.isActive ? styles.badgeOn : styles.badgeOff]}>
          {item.isActive ? 'Kurir aktif' : item.isCourier ? 'Nonaktif' : 'Bukan kurir'}
        </Text>
      </View>
      <Pressable accessibilityRole="button" disabled={busyId !== null} onPress={() => void toggle(item)} style={styles.linkButton}>
        <Text style={[styles.link, item.isActive && styles.danger]}>
          {busyId === item.id ? 'Memproses...' : item.isActive ? 'Nonaktifkan kurir' : 'Jadikan kurir'}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <View style={[styles.container, { maxWidth: contentMaxWidth }]}>
      <TextInput
        value={searchText}
        onChangeText={setSearchText}
        placeholder="Cari nama, username, atau email untuk menambah kurir"
        placeholderTextColor={Colors.secondaryText}
        accessibilityLabel="Cari pengguna"
        autoCapitalize="none"
        style={[styles.input, styles.search]}
      />
      {list.status === 'loading' ? (
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
      ) : list.status === 'error' ? (
        <View style={styles.padded}>
          <StateView status="error" message={list.error} onRetry={list.retry} />
        </View>
      ) : (
        <FlatList
          {...LIST_PERFORMANCE}
          data={list.data ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          extraData={busyId}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>{search ? 'Tidak ada pengguna yang cocok.' : 'Belum ada kurir. Cari pengguna di atas untuk menjadikannya kurir.'}</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1, width: '100%', alignSelf: 'center' },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  flex: { flex: 1 },
  search: { marginHorizontal: Spacing.lg, marginTop: Spacing.sm },
  list: { gap: Spacing.sm, padding: Spacing.lg },
  row: { gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.md, backgroundColor: Colors.surface },
  rowTop: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  name: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  meta: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  badge: { paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.pill, overflow: 'hidden', fontFamily: FontFamily.semiBold, fontSize: FontSize.caption },
  badgeOn: { backgroundColor: Colors.primaryLight, color: Colors.primary },
  badgeOff: { backgroundColor: Colors.border, color: Colors.text },
  input: {
    minHeight: 48,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    color: Colors.text,
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
  },
  linkButton: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  danger: { color: Colors.danger },
  empty: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body, textAlign: 'center', marginTop: Spacing.xl, paddingHorizontal: Spacing.lg },
});
