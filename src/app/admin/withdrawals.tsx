import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminGate } from '@/components/admin/AdminGate';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { KeyboardAware } from '@/components/common/KeyboardAware';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { CopyField } from '@/components/marketplace/CopyField';
import { LIST_PERFORMANCE } from '@/constants/listPerformance';
import { Colors, FontFamily, FontSize, MAX_FONT_SCALE, Radius, Spacing, Tone } from '@/constants/theme';
import { useQuery } from '@/hooks/useQuery';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { AdminWithdrawalService } from '@/lib/supabase/adminService';
import { confirmAction, showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';
import { formatRupiah } from '@/shared/format';
import { WITHDRAWAL_STATUS_LABEL, type AdminWithdrawalDto } from '@/shared/types/shop';

type Scope = 'requested' | 'done';
const TABS: { key: Scope; label: string }[] = [
  { key: 'requested', label: 'Menunggu transfer' },
  { key: 'done', label: 'Selesai' },
];
const dateTime = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const TONE = { requested: Tone.warning, paid: Tone.success, rejected: Tone.danger, processed: Tone.draft } as const;

/**
 * Permintaan tarik saldo. Admin mentransfer SENDIRI lewat bank/e-wallet di luar aplikasi,
 * lalu mencatat nomor referensinya di sini (atau menolak dengan alasan). Semua tercatat di log admin.
 */
export default function AdminWithdrawalsScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAware>
        <ScreenHeader title="Penarikan" fallbackHref="/admin" />
        <AdminGate>{() => <Withdrawals />}</AdminGate>
      </KeyboardAware>
    </SafeAreaView>
  );
}

function Withdrawals() {
  const { contentMaxWidth } = useResponsive();
  const [scope, setScope] = useState<Scope>('requested');
  const list = useQuery(`admin-withdrawals-${scope}`, (signal) => AdminWithdrawalService.list(scope, signal), 'Daftar penarikan belum bisa dimuat.');
  const [form, setForm] = useState<{ id: number; kind: 'paid' | 'reject'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  useReloadOnRefocus(list.reload);

  const submit = async (item: AdminWithdrawalDto) => {
    if (!form) return;
    const paid = form.kind === 'paid';
    const ok = await confirmAction(
      paid ? 'Sudah ditransfer' : 'Tolak penarikan',
      paid
        ? `Pastikan ${formatRupiah(item.amount)} sudah kamu transfer ke ${item.bankName} ${item.accountNumber ?? item.accountMasked}. Ini tidak bisa dibatalkan.`
        : `Saldo ${formatRupiah(item.amount)} dikembalikan ke ${item.shopName ?? item.sellerName}.`,
      paid ? 'Sudah Ditransfer' : 'Tolak',
      !paid,
    );
    if (!ok) return;
    setBusyId(item.id);
    try {
      if (paid) await AdminWithdrawalService.markPaid(item.id, form.text);
      else await AdminWithdrawalService.reject(item.id, form.text);
      list.setData((rows) => rows?.filter((row) => row.id !== item.id) ?? null);
      setForm(null);
      showMessage('Tersimpan', paid ? 'Penarikan ditandai sudah ditransfer. Penjual diberi tahu.' : 'Penarikan ditolak. Saldo penjual dikembalikan.');
    } catch (error) {
      showMessage('Gagal', errorMessage(error, 'Penarikan belum bisa diproses.'));
      list.reload();
    } finally {
      setBusyId(null);
    }
  };

  const renderItem = ({ item }: { item: AdminWithdrawalDto }) => {
    const tone = TONE[item.status];
    const editing = form?.id === item.id ? form : null;
    return (
      <View style={styles.row}>
        <View style={styles.rowTop}>
          <View style={styles.flex}>
            <Text style={styles.name}>{item.shopName ?? item.sellerName}</Text>
            <Text style={styles.meta}>
              {item.sellerName} · {item.email}
            </Text>
            <Text style={styles.meta}>Diajukan {dateTime.format(new Date(item.createdAt))}</Text>
          </View>
          <Text style={styles.amount}>{formatRupiah(item.amount)}</Text>
        </View>
        {item.environment === 'sandbox' && item.status === 'requested' ? (
          <Text style={styles.sandbox}>MODE UJI, tidak ada uang yang ditransfer. Saldo ini dari pembayaran sandbox.</Text>
        ) : null}
        <Text style={styles.meta}>
          {item.bankName}
          {item.accountHolder ? ` · a.n. ${item.accountHolder}` : ' · nama pemilik tidak diisi'}
        </Text>
        {item.accountNumber ? <CopyField label="Nomor rekening" value={item.accountNumber} /> : <Text style={styles.meta}>Rekening {item.accountMasked} (data lama)</Text>}

        {item.status !== 'requested' ? (
          <View style={styles.doneBox}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.badge, { backgroundColor: tone.bg, color: tone.fg }]}>
              {item.environment === 'dummy' ? 'Simulasi lama' : WITHDRAWAL_STATUS_LABEL[item.status]}
            </Text>
            {item.reference ? <Text style={styles.meta}>Referensi: {item.reference}</Text> : null}
            {item.rejectReason ? <Text style={styles.meta}>Alasan: {item.rejectReason}</Text> : null}
            {item.processedAt ? <Text style={styles.meta}>Diproses {dateTime.format(new Date(item.processedAt))}</Text> : null}
          </View>
        ) : editing ? (
          <View style={styles.form}>
            <Input
              label={editing.kind === 'paid' ? 'Nomor referensi transfer' : 'Alasan penolakan (dikirim ke penjual)'}
              value={editing.text}
              onChangeText={(text) => setForm({ ...editing, text })}
              autoCapitalize={editing.kind === 'paid' ? 'characters' : 'sentences'}
              maxLength={editing.kind === 'paid' ? 60 : 300}
              placeholder={editing.kind === 'paid' ? 'mis. nomor transaksi dari mobile banking' : 'mis. Nomor rekening tidak ditemukan'}
            />
            <View style={styles.actions}>
              <Button variant="light" disabled={busyId !== null} onPress={() => setForm(null)} style={styles.flex}>
                Batal
              </Button>
              <Button
                variant={editing.kind === 'paid' ? 'primary' : 'danger'}
                loading={busyId === item.id}
                disabled={busyId !== null || editing.text.trim().length < (editing.kind === 'paid' ? 3 : 5)}
                onPress={() => void submit(item)}
                style={styles.flex}>
                {editing.kind === 'paid' ? 'Simpan' : 'Tolak'}
              </Button>
            </View>
          </View>
        ) : (
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" disabled={busyId !== null} onPress={() => setForm({ id: item.id, kind: 'reject', text: '' })} style={styles.linkButton}>
              <Text style={[styles.link, styles.danger]}>Tolak</Text>
            </Pressable>
            <Button disabled={busyId !== null} onPress={() => setForm({ id: item.id, kind: 'paid', text: '' })} style={styles.flex}>
              Sudah Ditransfer
            </Button>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, { maxWidth: contentMaxWidth }]}>
      <View style={styles.tabs}>
        {TABS.map((item) => {
          const selected = item.key === scope;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              aria-selected={selected}
              onPress={() => {
                setForm(null);
                setScope(item.key);
              }}
              style={[styles.tab, selected && styles.tabSelected]}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.tabText, selected && styles.tabTextSelected]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>Transfer dilakukan manual lewat bank atau e-wallet milik LetCycle, lalu catat nomor referensinya di sini.</Text>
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
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          extraData={{ form, busyId }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.empty}>{scope === 'requested' ? 'Tidak ada permintaan yang menunggu.' : 'Belum ada penarikan yang diproses.'}</Text>}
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
  tabs: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  tab: { minHeight: 40, justifyContent: 'center', paddingHorizontal: Spacing.lg, borderRadius: Radius.pill, backgroundColor: Colors.surface },
  tabSelected: { backgroundColor: Colors.forest },
  tabText: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  tabTextSelected: { color: Colors.surface },
  hint: { paddingHorizontal: Spacing.lg, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 17 },
  list: { gap: Spacing.sm, padding: Spacing.lg, paddingBottom: Spacing.section },
  row: { gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.md, backgroundColor: Colors.surface },
  rowTop: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  name: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  meta: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  amount: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  sandbox: { color: Tone.warning.fg, backgroundColor: Tone.warning.bg, padding: Spacing.sm, borderRadius: Radius.xs, fontFamily: FontFamily.medium, fontSize: FontSize.caption },
  doneBox: { gap: 2 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.pill, overflow: 'hidden', fontFamily: FontFamily.semiBold, fontSize: FontSize.caption },
  form: { gap: Spacing.sm },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  linkButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.sm },
  link: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  danger: { color: Colors.danger },
  empty: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body, textAlign: 'center', marginTop: Spacing.xl },
});
