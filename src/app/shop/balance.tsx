import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { ShopGate } from '@/components/shop/ShopGate';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone } from '@/constants/theme';
import { useQuery } from '@/hooks/useQuery';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { PaymentService } from '@/lib/supabase/paymentService';
import { ShopService } from '@/lib/supabase/shopService';
import { confirmAction, showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';
import { formatRupiah } from '@/shared/format';
import { WITHDRAWAL_STATUS_LABEL, type WithdrawalDto } from '@/shared/types/shop';
import { ShopLimits, ShopValidator } from '@/shared/validators/shopValidator';

const dateTime = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/**
 * Saldo hasil penjualan & penarikan (RPC seller_balance / request_withdrawal).
 * Ini BUKAN dompet top up: saldo hanya bertambah dari subtotal pesanan yang diterima pembeli.
 * Penarikan ditransfer MANUAL oleh admin; aplikasi tidak mentransfer uang secara otomatis.
 */
export default function BalanceScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Saldo & Penarikan" fallbackHref="/shop" />
      <ShopGate>{(user) => <Balance userId={user.id} />}</ShopGate>
    </SafeAreaView>
  );
}

function Balance({ userId }: { userId: string }) {
  const { contentMaxWidth } = useResponsive();
  const balance = useQuery(`balance-${userId}`, () => ShopService.balance(), 'Gagal memuat saldo.');
  const history = useQuery(`withdrawals-${userId}`, ShopService.withdrawals, 'Gagal memuat riwayat penarikan.');
  const [amount, setAmount] = useState('');
  const [bank, setBank] = useState('');
  const [account, setAccount] = useState('');
  const [holder, setHolder] = useState('');
  const environment = useQuery('payment-environment', (signal) => PaymentService.environment(signal), 'Gagal memuat pengaturan.');
  const sandbox = environment.data === 'sandbox';
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const reloadBalance = balance.reload;
  const reloadHistory = history.reload;
  useReloadOnRefocus(
    useCallback(() => {
      reloadBalance();
      reloadHistory();
    }, [reloadBalance, reloadHistory]),
  );

  const available = balance.data?.available ?? 0;

  const withdraw = async () => {
    setError('');
    let body: ReturnType<typeof ShopValidator.withdrawal>;
    try {
      body = ShopValidator.withdrawal(amount, bank, account, available, holder);
    } catch (validationError) {
      setError(errorMessage(validationError, 'Data penarikan belum lengkap.'));
      return;
    }
    const ok = await confirmAction(
      'Ajukan penarikan',
      `Ajukan penarikan ${formatRupiah(body.amount)} ke ${body.bank} ****${body.account.slice(-4)}? Saldo langsung dicadangkan, lalu admin LetCycle mentransfer secara manual.${sandbox ? ' MODE UJI, tidak ada uang yang ditransfer.' : ''}`,
      'Ajukan',
    );
    if (!ok) return;
    setSending(true);
    try {
      await ShopService.withdraw(amount, bank, account, available, holder);
      showMessage('Penarikan diajukan', `${formatRupiah(body.amount)} ke ${body.bank} menunggu transfer admin. Kamu akan mendapat notifikasi setelah diproses.`);
      setAmount('');
      reloadBalance();
      reloadHistory();
    } catch (withdrawError) {
      setError(errorMessage(withdrawError, 'Penarikan gagal.'));
    } finally {
      setSending(false);
    }
  };

  if (balance.status === 'loading') return <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />;
  if (balance.status === 'error') {
    return (
      <View style={styles.padded}>
        <StateView status="error" message={balance.error} onRetry={balance.retry} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]} keyboardShouldPersistTaps="handled">
      {sandbox && (
        <View style={styles.ribbon} accessibilityRole="alert">
          <Text style={styles.ribbonText}>MODE UJI, tidak ada uang yang ditransfer</Text>
        </View>
      )}
      <View style={styles.hero} accessible accessibilityLabel={`Saldo tersedia ${formatRupiah(available)}`}>
        <Text style={styles.heroLabel}>Saldo tersedia</Text>
        <Text style={styles.heroValue}>{formatRupiah(available)}</Text>
      </View>
      <View style={styles.row}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{formatRupiah(balance.data?.onHold ?? 0)}</Text>
          <Text style={styles.statLabel}>Tertahan (pesanan belum selesai)</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{formatRupiah(balance.data?.withdrawn ?? 0)}</Text>
          <Text style={styles.statLabel}>Sudah ditarik (ditransfer)</Text>
        </View>
      </View>
      <Text style={styles.note}>
        Saldo berasal dari harga produk pesanan yang sudah diterima pembeli, dikurangi biaya admin LetCycle yang berlaku saat pesanan dibuat (ongkir tidak termasuk dan tidak dipotong). Saat kamu mengajukan penarikan, saldo langsung dicadangkan; admin LetCycle mentransfer secara manual dan mencatat nomor referensinya. Bila ditolak, saldo kembali.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Tarik saldo</Text>
        <Input
          label={`Jumlah (min. ${formatRupiah(ShopLimits.minWithdrawal)})`}
          value={amount}
          onChangeText={(text) => setAmount(text.replace(/[^\d]/g, ''))}
          keyboardType="number-pad"
          maxLength={9}
        />
        <Input label="Bank / e-wallet" value={bank} onChangeText={setBank} autoCapitalize="characters" maxLength={40} placeholder="mis. BRI" />
        <Input label="Nomor rekening" value={account} onChangeText={(text) => setAccount(text.replace(/[^\d]/g, ''))} keyboardType="number-pad" maxLength={20} />
        <Input label="Nama pemilik rekening (opsional)" value={holder} onChangeText={setHolder} autoCapitalize="words" maxLength={80} placeholder="Sesuai buku tabungan" />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Button loading={sending} disabled={available < ShopLimits.minWithdrawal} onPress={() => void withdraw()}>
          {available < ShopLimits.minWithdrawal ? 'Saldo belum cukup' : 'Ajukan Penarikan'}
        </Button>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Riwayat penarikan</Text>
        {history.status === 'loading' ? (
          <ActivityIndicator color={Colors.primary} />
        ) : (history.data ?? []).length === 0 ? (
          <Text style={styles.note}>Belum ada penarikan.</Text>
        ) : (
          (history.data ?? []).map((item) => <HistoryRow key={item.id} item={item} />)
        )}
      </View>
    </ScrollView>
  );
}

const TONE_BY_STATUS = { requested: Tone.warning, paid: Tone.success, rejected: Tone.danger, processed: Tone.draft } as const;

function HistoryRow({ item }: { item: WithdrawalDto }) {
  const tone = TONE_BY_STATUS[item.status];
  return (
    <View style={styles.historyRow}>
      <View style={styles.flex}>
        <Text style={styles.historyTitle}>
          {item.bankName} {item.accountMasked}
        </Text>
        <Text style={styles.statLabel}>{dateTime.format(new Date(item.createdAt))}</Text>
        {item.status === 'paid' && item.reference ? <Text style={styles.statLabel}>Referensi: {item.reference}</Text> : null}
        {item.status === 'rejected' && item.rejectReason ? <Text style={styles.statLabel}>Alasan: {item.rejectReason}</Text> : null}
        <View style={[styles.statusChip, { backgroundColor: tone.bg }]}>
          <Text style={[styles.statusChipText, { color: tone.fg }]}>{item.simulated ? 'Simulasi lama' : WITHDRAWAL_STATUS_LABEL[item.status]}</Text>
        </View>
      </View>
      <Text style={[styles.historyAmount, item.status === 'rejected' && styles.amountRejected]}>
        {item.status === 'rejected' ? '' : '−'}
        {formatRupiah(item.amount)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ribbon: { padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Tone.warning.bg },
  ribbonText: { color: Tone.warning.fg, fontFamily: FontFamily.semiBold, fontSize: FontSize.small, textAlign: 'center' },
  statusChip: { alignSelf: 'flex-start', marginTop: Spacing.xs, paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.pill },
  statusChipText: { fontFamily: FontFamily.medium, fontSize: FontSize.caption },
  amountRejected: { color: Colors.secondaryText, textDecorationLine: 'line-through' },
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  flex: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.section },
  hero: { gap: Spacing.xs, padding: Spacing.xl, borderRadius: Radius.md, backgroundColor: Colors.forest },
  heroLabel: { color: Colors.onDarkMuted, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  heroValue: { color: Colors.surface, fontFamily: FontFamily.semiBold, fontSize: FontSize.hero },
  row: { flexDirection: 'row', gap: Spacing.sm },
  stat: { flex: 1, gap: 2, padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Colors.surface },
  statValue: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  statLabel: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  note: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  card: { gap: Spacing.md, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  cardTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.border },
  historyTitle: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  historyAmount: { color: Colors.danger, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
});
