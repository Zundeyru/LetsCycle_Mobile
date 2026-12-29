import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { saveQrImage } from '@/lib/payment/saveQrImage';
import { OrderService } from '@/lib/supabase/orderService';
import { PaymentService } from '@/lib/supabase/paymentService';
import { toast } from '@/lib/ui/toast';
import { errorMessage } from '@/shared/errors';
import { formatRupiah } from '@/shared/format';
import type { PaymentStatus } from '@/shared/types/supabase';

/** Cadangan bila Realtime terputus: tanya status ke server tiap 10 detik selama QR aktif. */
const POLL_MS = 10_000;

const STEPS = [
  'Buka aplikasi e-wallet atau m-banking yang mendukung QRIS.',
  'Pindai QR di atas, atau simpan gambarnya lalu unggah dari galeri di aplikasi pembayaranmu.',
  'Pastikan nominal dan nama penerima sudah benar, lalu konfirmasi pembayaran.',
  'Tetap di layar ini: status berubah otomatis setelah pembayaran diterima.',
];

function formatCountdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function PayOrderScreen() {
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = Number(idParam);
  const validId = Number.isInteger(id) && id > 0;
  const { user } = useAuth();
  const { contentMaxWidth } = useResponsive();

  const order = useQuery(validId && user ? `pay-order-${id}` : null, (signal) => OrderService.get(id, signal), 'Gagal memuat pesanan.');
  const data = order.data;
  const isBuyer = !!data && data.buyerId === user?.id;
  const waiting = isBuyer && data.status === 'unpaid';

  /** Naik saat pembeli meminta QR baru (QR lama kedaluwarsa) -> useQuery membuat QR lagi. */
  const [round, setRound] = useState(0);
  const qr = useQuery(waiting ? `qris-${id}-${round}` : null, () => PaymentService.createQris(id), 'QRIS belum bisa dibuat.');
  const payment = qr.data;

  const [now, setNow] = useState(() => Date.now());
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);

  const remaining = payment ? new Date(payment.expiresAt).getTime() - now : 0;
  const qrActive = waiting && !!payment && remaining > 0;

  // Hitung mundur masa berlaku QR.
  useEffect(() => {
    if (!payment) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [payment]);

  // Status lunas ditetapkan server; layar hanya mendengarkan (Realtime) lalu memuat ulang pesanan.
  const reloadOrder = order.reload;
  useEffect(() => {
    if (!waiting || !payment) return;
    return PaymentService.subscribe(id, (status) => {
      setPaymentStatus(status);
      if (status === 'settled' || status === 'refund_needed') reloadOrder();
    });
  }, [id, waiting, payment, reloadOrder]);

  // Cadangan: cek berkala ke server (juga menangkap notifikasi Midtrans yang terlambat).
  useEffect(() => {
    if (!qrActive) return;
    let stopped = false;
    const tick = async () => {
      if (AppState.currentState !== 'active') return;
      try {
        const result = await PaymentService.check(id);
        if (stopped) return;
        setPaymentStatus(result.paymentStatus);
        if (result.paymentStatus !== 'pending' || result.orderStatus !== 'unpaid') reloadOrder();
      } catch {
        // Diam: pengecekan berikutnya / Realtime / tombol "Cek status" tetap tersedia.
      }
    };
    const timer = setInterval(() => void tick(), POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [id, qrActive, reloadOrder]);

  const checkNow = async () => {
    setChecking(true);
    try {
      const result = await PaymentService.check(id);
      setPaymentStatus(result.paymentStatus);
      if (result.paymentStatus === 'pending' && result.orderStatus === 'unpaid') {
        toast.info('Belum ada pembayaran masuk. Jika sudah membayar, tunggu sebentar lalu cek lagi.');
      }
      reloadOrder();
    } catch (error) {
      toast.error(errorMessage(error, 'Status belum bisa dicek. Coba lagi.'));
    } finally {
      setChecking(false);
    }
  };

  const saveQr = async () => {
    if (!payment) return;
    setSaving(true);
    try {
      const result = await saveQrImage(payment.qrUrl, payment.orderCode);
      if (result === 'saved') toast.success('Gambar QR tersimpan di galeri.');
      else if (result === 'denied') toast.error('Izin menyimpan foto ditolak. Aktifkan di Pengaturan ponsel untuk menyimpan QR.');
    } catch {
      toast.error('Gambar QR belum bisa disimpan. Coba lagi, atau pindai langsung dari layar ini.');
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async () => {
    if (!payment) return;
    await Clipboard.setStringAsync(payment.qrUrl);
    toast.success('Tautan QR disalin.');
  };

  const header = <ScreenHeader title="Bayar dengan QRIS" fallbackHref={validId ? `/orders/${id}` : '/orders'} />;

  if (!validId || order.status === 'error' || (order.status === 'success' && (!data || !isBuyer))) {
    return (
      <SafeAreaView style={styles.safeArea}>
        {header}
        <View style={styles.padded}>
          <StateView
            status={order.status === 'error' ? 'error' : 'empty'}
            message={order.status === 'error' ? order.error : 'Pesanan tidak ditemukan.'}
            onRetry={order.retry}
          />
        </View>
      </SafeAreaView>
    );
  }
  if (!data) {
    return (
      <SafeAreaView style={styles.safeArea}>
        {header}
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
      </SafeAreaView>
    );
  }

  // Sudah lunas -> layar sukses.
  if (data.paidAt && data.status !== 'unpaid') {
    return (
      <SafeAreaView style={styles.safeArea}>
        {header}
        <ScrollView contentContainerStyle={[styles.scroll, styles.center, { maxWidth: contentMaxWidth }]}>
          <View style={styles.successIcon}>
            <MaterialCommunityIcons name="check-bold" size={44} color={Colors.surface} />
          </View>
          <Text style={styles.successTitle}>Pembayaran berhasil</Text>
          <Text style={[styles.text, styles.centerText]}>
            {formatRupiah(data.total)} untuk pesanan {data.code} sudah diterima. Penjual akan segera memproses pesananmu.
          </Text>
          <View style={styles.successActions}>
            <Button onPress={() => router.replace({ pathname: '/orders/[id]', params: { id: String(data.id) } })}>Lihat Pesanan</Button>
            <Button variant="light" onPress={() => router.replace('/(tabs)/marketplace')}>
              Lanjut Belanja
            </Button>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Tidak menunggu pembayaran lagi (dibatalkan / batas waktu lewat).
  if (!waiting) {
    return (
      <SafeAreaView style={styles.safeArea}>
        {header}
        <View style={styles.padded}>
          <StateView
            status="empty"
            message={
              paymentStatus === 'refund_needed'
                ? 'Pembayaranmu diterima setelah pesanan dibatalkan. Admin LetCycle sudah diberi tahu untuk memproses pengembalian dana.'
                : 'Pesanan ini tidak lagi menunggu pembayaran.'
            }
            onRetry={order.retry}
          />
          <Button variant="light" onPress={() => router.replace({ pathname: '/orders/[id]', params: { id: String(data.id) } })}>
            Lihat Pesanan
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  const sandbox = payment?.environment === 'sandbox';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      {header}
      {sandbox && (
        <View style={styles.ribbon} accessibilityRole="alert">
          <MaterialCommunityIcons name="flask-outline" size={18} color={Tone.warning.fg} />
          <Text style={styles.ribbonText}>MODE UJI — jangan bayar dengan e-wallet asli</Text>
        </View>
      )}
      <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]}>
        <View style={[styles.card, styles.center]}>
          <Text style={styles.text}>Total pembayaran</Text>
          <Text style={styles.amount}>{formatRupiah(payment?.amount ?? data.total)}</Text>
          <Text style={styles.text}>Pesanan {data.code} · {data.shopName}</Text>

          <View style={styles.qrBox}>
            {qr.status === 'error' ? (
              <View style={styles.qrMessage}>
                <Text style={[styles.text, styles.centerText]}>{qr.error}</Text>
                <Button variant="light" onPress={qr.retry}>
                  Coba Lagi
                </Button>
              </View>
            ) : !payment ? (
              <View style={styles.qrMessage}>
                <ActivityIndicator color={Colors.primary} />
                <Text style={styles.text}>Membuat kode QRIS…</Text>
              </View>
            ) : qrActive ? (
              <Image
                source={payment.qrUrl}
                style={styles.qrImage}
                contentFit="contain"
                accessibilityLabel={`Kode QRIS pembayaran ${formatRupiah(payment.amount)}`}
              />
            ) : (
              <View style={styles.qrMessage}>
                <MaterialCommunityIcons name="timer-off-outline" size={36} color={Colors.secondaryText} />
                <Text style={[styles.text, styles.centerText]}>QR ini sudah kedaluwarsa. Buat QR baru untuk melanjutkan pembayaran.</Text>
                <Button onPress={() => setRound((value) => value + 1)}>Buat QR Baru</Button>
              </View>
            )}
          </View>

          {qrActive && (
            <Text style={styles.countdown} accessibilityLiveRegion="polite">
              Berlaku {formatCountdown(remaining)} lagi
            </Text>
          )}
        </View>

        {qrActive && (
          <View style={styles.actions}>
            <Button variant="light" loading={saving} disabled={saving} onPress={saveQr} style={styles.flex}>
              Simpan QR
            </Button>
            {sandbox && (
              <Button variant="light" onPress={copyLink} style={styles.flex}>
                Salin tautan QR
              </Button>
            )}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Cara membayar</Text>
          {STEPS.map((step, index) => (
            <View key={step} style={styles.step}>
              <Text style={styles.stepNumber}>{index + 1}</Text>
              <Text style={[styles.text, styles.flex]}>{step}</Text>
            </View>
          ))}
          {sandbox && (
            <Text style={styles.warning}>
              Mode uji: salin tautan QR lalu tempel di Simulator QRIS Midtrans (sandbox) untuk mensimulasikan pembayaran.
            </Text>
          )}
        </View>
      </ScrollView>
      <View style={[styles.footer, { maxWidth: contentMaxWidth }]}>
        <Button loading={checking} disabled={checking || !payment} onPress={checkNow} style={styles.flex}>
          Cek Status Pembayaran
        </Button>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl, gap: Spacing.lg },
  loading: { marginTop: Spacing.section },
  flex: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg },
  center: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
  card: { gap: Spacing.sm, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  cardTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  text: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  warning: { color: Tone.warning.fg, fontFamily: FontFamily.medium, fontSize: FontSize.small, lineHeight: 19 },
  amount: { color: Colors.primary, fontFamily: FontFamily.bold, fontSize: FontSize.display },
  ribbon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: Tone.warning.bg,
  },
  ribbonText: { flexShrink: 1, color: Tone.warning.fg, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
  qrBox: {
    width: '100%',
    maxWidth: 300,
    aspectRatio: 1,
    marginTop: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  qrImage: { width: '100%', height: '100%' },
  qrMessage: { alignItems: 'center', gap: Spacing.md, padding: Spacing.lg },
  countdown: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  step: { flexDirection: 'row', gap: Spacing.md },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    overflow: 'hidden',
    textAlign: 'center',
    lineHeight: 22,
    color: Colors.primary,
    backgroundColor: Colors.primaryLight,
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.caption,
  },
  successIcon: {
    width: 84,
    height: 84,
    marginTop: Spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 42,
    backgroundColor: Colors.primary,
  },
  successTitle: { color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.display },
  successActions: { alignSelf: 'stretch', gap: Spacing.sm, marginTop: Spacing.md },
  footer: {
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background,
  },
});
