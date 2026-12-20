import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminGate } from '@/components/admin/AdminGate';
import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { LIST_PERFORMANCE } from '@/constants/listPerformance';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone, MAX_FONT_SCALE } from '@/constants/theme';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { AdminUserService } from '@/lib/supabase/adminService';
import { confirmAction, showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';
import type { AdminUserDto } from '@/shared/types/admin';

/** Kelola pengguna: cari, tangguhkan (dengan alasan), aktifkan lagi. RPC admin_* di database (dicatat di log). */
export default function AdminUsersScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Pengguna" fallbackHref="/admin" />
      <AdminGate>{(admin) => <Users adminId={admin.id} />}</AdminGate>
    </SafeAreaView>
  );
}

function Users({ adminId }: { adminId: string }) {
  const { contentMaxWidth } = useResponsive();
  const [searchText, setSearchText] = useState('');
  const search = useDebouncedValue(searchText.trim());
  const users = useQuery(`admin-users-${search}`, (signal) => AdminUserService.list(search, signal), 'Daftar pengguna belum bisa dimuat.');
  const [suspending, setSuspending] = useState<{ id: string; reason: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const setStatus = async (user: AdminUserDto, status: 'active' | 'suspended', reason: string) => {
    setBusyId(user.id);
    try {
      await AdminUserService.setStatus(user.id, status, reason);
      users.setData((rows) => rows?.map((row) => (row.id === user.id ? { ...row, status } : row)) ?? null);
      setSuspending(null);
      showMessage('Berhasil', status === 'suspended' ? `${user.fullName} ditangguhkan.` : `${user.fullName} aktif kembali.`);
    } catch (error) {
      showMessage('Gagal', errorMessage(error, 'Status pengguna belum bisa diubah.'));
    } finally {
      setBusyId(null);
    }
  };

  const renderUser = ({ item }: { item: AdminUserDto }) => {
    const isSelf = item.id === adminId;
    const editing = suspending?.id === item.id;
    return (
      <View style={[styles.row, item.status === 'suspended' && styles.suspended]}>
        <View style={styles.rowTop}>
          <View style={styles.flex}>
            <Text style={styles.name}>
              {item.fullName}
              {item.role === 'admin' ? '  · Admin' : ''}
            </Text>
            <Text style={styles.meta}>{item.email}</Text>
            {item.shopName ? <Text style={styles.meta}>Toko: {item.shopName}{item.shopActive ? '' : ' (tutup)'}</Text> : null}
          </View>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.badge, item.status === 'active' ? styles.badgeOn : styles.badgeOff]}>
            {item.status === 'active' ? 'Aktif' : 'Ditangguhkan'}
          </Text>
        </View>
        {editing ? (
          <View style={styles.form}>
            <TextInput
              value={suspending.reason}
              onChangeText={(reason) => setSuspending({ id: item.id, reason })}
              placeholder="Alasan penangguhan (dikirim ke pengguna)"
              placeholderTextColor={Colors.secondaryText}
              accessibilityLabel={`Alasan menangguhkan ${item.fullName}`}
              maxLength={300}
              style={styles.input}
            />
            <View style={styles.actions}>
              <Button variant="light" disabled={busyId !== null} onPress={() => setSuspending(null)} style={styles.flex}>
                Batal
              </Button>
              <Button
                loading={busyId === item.id}
                disabled={suspending.reason.trim().length < 5}
                onPress={() => void setStatus(item, 'suspended', suspending.reason)}
                style={styles.flex}>
                Tangguhkan
              </Button>
            </View>
          </View>
        ) : isSelf ? (
          <Text style={styles.meta}>Ini akunmu (tidak bisa menangguhkan diri sendiri).</Text>
        ) : item.status === 'active' ? (
          <Pressable accessibilityRole="button" disabled={busyId !== null} onPress={() => setSuspending({ id: item.id, reason: '' })} style={styles.linkButton}>
            <Text style={[styles.link, styles.danger]}>Tangguhkan akun</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            disabled={busyId !== null}
            onPress={async () => {
              if (await confirmAction('Aktifkan akun', `Aktifkan kembali ${item.fullName}?`, 'Aktifkan')) await setStatus(item, 'active', '');
            }}
            style={styles.linkButton}>
            <Text style={styles.link}>{busyId === item.id ? 'Memproses...' : 'Aktifkan kembali'}</Text>
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, { maxWidth: contentMaxWidth }]}>
      <TextInput
        value={searchText}
        onChangeText={setSearchText}
        placeholder="Cari nama, username, atau email"
        placeholderTextColor={Colors.secondaryText}
        accessibilityLabel="Cari pengguna"
        autoCapitalize="none"
        style={[styles.input, styles.search]}
      />
      {users.status === 'loading' ? (
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
      ) : users.status === 'error' ? (
        <View style={styles.padded}>
          <StateView status="error" message={users.error} onRetry={users.retry} />
        </View>
      ) : (
        <FlatList
          {...LIST_PERFORMANCE}
          data={users.data ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderUser}
          extraData={{ suspending, busyId }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          initialNumToRender={12}
          ListEmptyComponent={<Text style={styles.empty}>Tidak ada pengguna yang cocok.</Text>}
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
  suspended: { backgroundColor: Tone.danger.bg },
  rowTop: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  name: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  meta: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  badge: { paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.pill, overflow: 'hidden', fontFamily: FontFamily.semiBold, fontSize: FontSize.caption },
  badgeOn: { backgroundColor: Colors.primaryLight, color: Colors.primary },
  badgeOff: { backgroundColor: Colors.danger, color: Colors.surface },
  form: { gap: Spacing.sm },
  actions: { flexDirection: 'row', gap: Spacing.sm },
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
  empty: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body, textAlign: 'center', marginTop: Spacing.xl },
});
