import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { CopyField } from '@/components/marketplace/CopyField';
import { OrderStatusBadge } from '@/components/marketplace/OrderStatusBadge';
import { StarRating } from '@/components/marketplace/StarRating';
import { KeyboardAware } from '@/components/common/KeyboardAware';
import { IMAGE_PLACEHOLDER } from '@/constants/images';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useQuery } from '@/hooks/useQuery';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { useResponsive } from '@/hooks/useResponsive';
import { OrderService } from '@/lib/supabase/orderService';
import { ShipmentService } from '@/lib/supabase/shipmentService';
import { SHIPPING_ZONE_LABEL } from '@/lib/supabase/shippingService';
import { confirmAction, showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';
import { formatRupiah } from '@/shared/format';
import { RETURN_WINDOW_DAYS } from '@/shared/orderStatus';
import type { OrderDto } from '@/shared/types/marketplace';
import { SHIPMENT_STATUS_LABEL } from '@/shared/types/shipments';

const dateTime = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const formatDate = (iso: string) => dateTime.format(new Date(iso));

function timeline(order: OrderDto) {
  return [
    { label: 'Pesanan dibuat', at: order.createdAt },
    { label: order.paidWithSimulation ? 'Dibayar (Simulasi)' : 'Dibayar', at: order.paidAt },
    { label: `Dikirim${order.courier ? ` (${order.courier})` : ''}`, at: order.shippedAt },
    { label: 'Diterima pembeli', at: order.completedAt },
    { label: 'Dibatalkan', at: order.cancelledAt },
  ].filter((step): step is { label: string; at: string } => step.at !== null);
}

/** "sesama provinsi · 2 kg × Rp6.000" — dari kolom yang disimpan database saat checkout (pesanan lama: + layanan). */
function shippingDetail(order: OrderDto): string | null {
  const { service, zone, billableWeightKg, ratePerKg } = order.shipping;
  if (!zone || !billableWeightKg || !ratePerKg) return null;
  const legacyService = service ? `${service === 'kargo' ? 'Kargo' : 'Reguler'} · ` : '';
  return `${legacyService}${SHIPPING_ZONE_LABEL[zone]} · ${billableWeightKg} kg × ${formatRupiah(ratePerKg)}`;
}

function paymentLabel(order: OrderDto): string {
  if (order.paymentMethod === 'qris') return 'QRIS';
  if (order.paidWithSimulation || order.paymentMethod === 'simulasi') return 'Simulasi (uang uji lama)';
  return order.paidAt ? 'Dibayar' : 'Belum dibayar';
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

export default function OrderDetailScreen() {
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = Number(idParam);
  const validId = Number.isInteger(id) && id > 0;
  const { user } = useAuth();
  const { contentMaxWidth } = useResponsive();
  const order = useQuery(validId && user ? `order-${id}` : null, (signal) => OrderService.get(id, signal), 'Gagal memuat pesanan.');
  const data = order.data;
  useRefreshOnForeground(order.reload);
  const shipment = useQuery(validId && user ? `order-shipment-${id}` : null, (signal) => ShipmentService.forOrder(id, signal), 'Gagal memuat pengiriman.');
  const shipmentData = shipment.data;
  // Status pengiriman berubah (kurir mengambil/menjemput/mengantar) -> muat ulang tanpa menarik layar.
  const reloadOrder = order.reload;
  const reloadShipment = shipment.reload;
  useEffect(() => {
    if (!validId || !user) return;
    return ShipmentService.subscribe(id, null, () => {
      reloadShipment();
      reloadOrder();
    });
  }, [id, validId, user, reloadShipment, reloadOrder]);
  const isBuyer = !!data && data.buyerId === user?.id;
  const isSeller = !!data && data.sellerId === user?.id;
  const reviewed = useQuery(
    isBuyer && data?.status === 'completed' ? `reviewed-${id}` : null,
    () => OrderService.reviewedProductIds(id),
    'Gagal memuat ulasan.',
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<{ productId: number; rating: number; comment: string } | null>(null);
  const [returnReason, setReturnReason] = useState<string | null>(null);
  /** Waktu saat layar dibuka (render harus murni, jadi Date.now() tidak dipanggil di render). */
  const [openedAt] = useState(() => Date.now());

  /** Jalankan aksi RPC lalu muat ulang pesanan; pesan galat dari database (Bahasa Indonesia) ditampilkan apa adanya. */
  const run = async (key: string, action: () => Promise<void>, success: string) => {
    setBusy(key);
    try {
      await action();
      showMessage('Berhasil', success);
      order.reload();
      reviewed.reload();
      shipment.reload();
      return true;
    } catch (error) {
      showMessage('Gagal', errorMessage(error, 'Coba lagi beberapa saat lagi.'));
      order.reload();
      return false;
    } finally {
      setBusy(null);
    }
  };

  if (!validId || order.status === 'error' || (order.status === 'success' && !data)) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScreenHeader title="Detail pesanan" fallbackHref="/orders" />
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
        <ScreenHeader title="Detail pesanan" fallbackHref="/orders" />
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
      </SafeAreaView>
    );
  }

  const canReturn =
    isBuyer &&
    data.status === 'completed' &&
    !!data.completedAt &&
    openedAt - new Date(data.completedAt).getTime() < RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const reviewedIds = new Set(reviewed.data ?? []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAware>
      <ScreenHeader title={data.code} fallbackHref={isSeller ? '/shop/orders' : '/orders'} />
      <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            {/* Lawan transaksi + foto profilnya (penjual melihat pembeli, pembeli melihat toko). */}
            <View style={styles.party}>
              <Avatar
                name={isSeller ? data.buyerName : data.shopName}
                url={isSeller ? data.buyerAvatarUrl : data.sellerAvatarUrl}
                size={36}
              />
              <Text style={styles.cardTitle}>{isSeller ? `Pembeli: ${data.buyerName}` : data.shopName}</Text>
            </View>
            {/* Label status tidak menyusut ("Dike…" di layar 360 dp); nama yang turun baris. */}
            <OrderStatusBadge status={data.status} style={styles.noShrink} />
          </View>
          <CopyField label="Nomor pesanan" value={data.code} />
          {data.status === 'unpaid' && (
            <Text style={styles.warning}>Bayar sebelum {formatDate(data.payDeadline)} atau pesanan dibatalkan otomatis.</Text>
          )}
          {data.status === 'return_requested' && data.returnReason ? (
            <Text style={styles.text}>Alasan pengembalian: {data.returnReason}</Text>
          ) : null}
        </View>

        <Section title="Produk">
          {data.items.map((item) => (
            <View key={item.id} style={styles.itemBlock}>
              <View style={styles.item}>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`Lihat produk ${item.name}`}
                  disabled={!item.productId}
                  onPress={() => item.productId && router.push({ pathname: '/product/[id]', params: { id: String(item.productId) } })}
                  style={styles.thumb}>
                  {item.imageUrl ? <Image cachePolicy="memory-disk" placeholder={IMAGE_PLACEHOLDER} source={item.imageUrl} style={styles.thumbImage} contentFit="cover" /> : null}
                </Pressable>
                <View style={styles.flex}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.text}>
                    {item.qty} × {formatRupiah(item.price)}
                  </Text>
                </View>
                <Text style={styles.itemTotal}>{formatRupiah(item.qty * item.price)}</Text>
              </View>

              {isBuyer && data.status === 'completed' && item.productId !== null && reviewed.status === 'success' && (
                reviewedIds.has(item.productId) ? (
                  <Text style={styles.done}>✓ Sudah diulas</Text>
                ) : reviewing?.productId === item.productId ? (
                  <View style={styles.form}>
                    <StarRating value={reviewing.rating} size={26} onChange={(rating) => setReviewing({ ...reviewing, rating })} />
                    <TextInput
                      value={reviewing.comment}
                      onChangeText={(comment) => setReviewing({ ...reviewing, comment })}
                      placeholder="Ceritakan pengalamanmu (opsional)"
                      placeholderTextColor={Colors.secondaryText}
                      accessibilityLabel="Isi ulasan"
                      multiline
                      maxLength={1000}
                      style={styles.input}
                    />
                    <View style={styles.formActions}>
                      <Button variant="light" disabled={busy !== null} onPress={() => setReviewing(null)} style={styles.flex}>
                        Batal
                      </Button>
                      <Button
                        loading={busy === 'review'}
                        disabled={reviewing.rating === 0}
                        style={styles.flex}
                        onPress={async () => {
                          const ok = await run(
                            'review',
                            () => OrderService.review(data.id, reviewing.productId, reviewing.rating, reviewing.comment),
                            'Terima kasih, ulasanmu sudah tersimpan.',
                          );
                          if (ok) setReviewing(null);
                        }}>
                        Kirim Ulasan
                      </Button>
                    </View>
                  </View>
                ) : (
                  <Button variant="outline" onPress={() => setReviewing({ productId: item.productId ?? 0, rating: 0, comment: '' })}>
                    <Text style={styles.outlineText}>Beri Ulasan</Text>
                  </Button>
                )
              )}
            </View>
          ))}
          <View style={styles.divider} />
          <View style={styles.rowBetween}>
            <Text style={styles.text}>Subtotal</Text>
            <Text style={styles.text}>{formatRupiah(data.subtotal)}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.text}>Ongkir</Text>
            <Text style={styles.text}>{formatRupiah(data.shippingFee)}</Text>
          </View>
          {shippingDetail(data) ? <Text style={styles.caption}>{shippingDetail(data)}</Text> : null}
          {shipmentData?.distanceKm ? (
            <Text style={styles.caption}>Jarak ± {shipmentData.distanceKm.toLocaleString('id-ID')} km (garis lurus, perkiraan)</Text>
          ) : null}
          {data.buyerFee > 0 && (
            <View style={styles.rowBetween}>
              <Text style={styles.text}>Biaya layanan LetCycle</Text>
              <Text style={styles.text}>{formatRupiah(data.buyerFee)}</Text>
            </View>
          )}
          <View style={styles.rowBetween}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatRupiah(data.total)}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.text}>Metode bayar</Text>
            <Text style={styles.text}>{paymentLabel(data)}</Text>
          </View>
          {isSeller && (
            <View style={styles.sellerShare}>
              <View style={styles.rowBetween}>
                <Text style={styles.text}>Biaya admin LetCycle ({data.adminFeePercent.toLocaleString('id-ID')}% dari produk)</Text>
                <Text style={styles.text}>−{formatRupiah(data.adminFee)}</Text>
              </View>
              <View style={styles.rowBetween}>
                <Text style={styles.textStrong}>Kamu terima</Text>
                <Text style={styles.textStrong}>{formatRupiah(data.subtotal - data.adminFee)}</Text>
              </View>
              <Text style={styles.caption}>
                Ongkir {formatRupiah(data.shippingFee)} untuk biaya pengiriman, tidak masuk saldo dan tidak kena potongan.
                {data.buyerFee > 0 ? ` Biaya layanan ${formatRupiah(data.buyerFee)} dibayar pembeli ke LetCycle, tidak memotong bagianmu.` : ''}
              </Text>
            </View>
          )}
        </Section>

        <Section title="Pengiriman">
          <Text style={styles.textStrong}>
            {data.address.recipient} · {data.address.phone}
          </Text>
          <Text style={styles.text}>
            {data.address.fullAddress}, {data.address.city}
          </Text>
          {data.trackingNumber ? (
            <View style={styles.tracking}>
              <CopyField label="Nomor pelacakan" value={data.trackingNumber} />
              <Text style={styles.text}>
                Kurir: {shipmentData?.kind === 'internal' ? (shipmentData.courierName ?? 'menunggu kurir LetCycle') : data.courier}
                {shipmentData ? ` · ${shipmentData.kind === 'internal' ? SHIPMENT_STATUS_LABEL[shipmentData.status] : 'dikirim ekspedisi'}` : ''}
              </Text>
            </View>
          ) : null}
          {shipmentData ? (
            <Button variant="light" onPress={() => router.push({ pathname: '/orders/[id]/tracking', params: { id: String(data.id) } })}>
              Lacak Paket
            </Button>
          ) : null}
        </Section>

        <Section title="Riwayat pesanan">
          {timeline(data).map((step, index, steps) => (
            <View key={step.label} style={styles.step}>
              <View style={styles.stepRail}>
                <View style={[styles.stepDot, index === steps.length - 1 && styles.stepDotActive]} />
                {index < steps.length - 1 && <View style={styles.stepLine} />}
              </View>
              <View style={styles.stepBody}>
                <Text style={styles.textStrong}>{step.label}</Text>
                <Text style={styles.text}>{formatDate(step.at)}</Text>
              </View>
            </View>
          ))}
        </Section>

        {returnReason !== null && (
          <Section title="Ajukan pengembalian">
            <TextInput
              value={returnReason}
              onChangeText={setReturnReason}
              placeholder="Jelaskan alasan (min. 10 karakter), mis. produk rusak saat diterima"
              placeholderTextColor={Colors.secondaryText}
              accessibilityLabel="Alasan pengembalian"
              multiline
              maxLength={500}
              style={styles.input}
            />
            <View style={styles.formActions}>
              <Button variant="light" disabled={busy !== null} onPress={() => setReturnReason(null)} style={styles.flex}>
                Batal
              </Button>
              <Button
                loading={busy === 'return'}
                style={styles.flex}
                onPress={async () => {
                  const ok = await run('return', () => OrderService.requestReturn(data.id, returnReason), 'Pengajuan pengembalian terkirim ke admin.');
                  if (ok) setReturnReason(null);
                }}>
                Kirim Pengajuan
              </Button>
            </View>
          </Section>
        )}

      </ScrollView>

      {/* Aksi utama sesuai peran & status. Database (RPC lock_order) tetap memvalidasi pelaku dan status. */}
      <View style={[styles.footer, { maxWidth: contentMaxWidth }]}>
        {isBuyer && data.status === 'unpaid' && (
          <>
            <Button
              variant="light"
              disabled={busy !== null}
              style={styles.flex}
              onPress={async () => {
                if (await confirmAction('Batalkan pesanan', 'Pesanan dibatalkan dan stok dikembalikan ke toko.', 'Batalkan', true)) {
                  await run('cancel', () => OrderService.cancel(data.id), 'Pesanan dibatalkan.');
                }
              }}>
              Batalkan
            </Button>
            <Button
              disabled={busy !== null}
              style={styles.flex}
              onPress={() => router.push({ pathname: '/orders/pay/[id]', params: { id: String(data.id) } })}>
              Bayar dengan QRIS
            </Button>
          </>
        )}
        {isBuyer && data.status === 'shipped' && (
          <Button
            loading={busy === 'complete'}
            style={styles.flex}
            onPress={async () => {
              if (await confirmAction('Pesanan diterima', 'Pastikan barang sudah kamu terima dengan baik.', 'Sudah Diterima')) {
                await run('complete', () => OrderService.complete(data.id), 'Pesanan selesai. Jangan lupa beri ulasan.');
              }
            }}>
            Pesanan Diterima
          </Button>
        )}
        {canReturn && returnReason === null && (
          <Button variant="light" style={styles.flex} onPress={() => setReturnReason('')}>
            Ajukan Pengembalian
          </Button>
        )}
        {isSeller && data.status === 'paid' && (
          <Button loading={busy === 'process'} style={styles.flex} onPress={() => void run('process', () => OrderService.process(data.id), 'Pesanan sedang dikemas.')}>
            Proses Pesanan
          </Button>
        )}
        {isSeller && data.status === 'packed' && shipment.status === 'success' && !shipmentData && (
          <Button
            loading={busy === 'ready'}
            disabled={busy !== null}
            style={styles.flex}
            onPress={async () => {
              if (await confirmAction('Siap dijemput', 'Pastikan paket sudah dikemas rapi. Kurir LetCycle yang aktif akan diberi tahu untuk menjemput.', 'Siap Dijemput')) {
                await run('ready', () => ShipmentService.markReady(data.id), 'Kurir LetCycle sudah diberi tahu. Nomor pelacakan dibuat.');
              }
            }}>
            Siap Dijemput Kurir
          </Button>
        )}
        {isSeller && data.status === 'packed' && shipmentData && (
          <Text style={[styles.text, styles.flex]}>
            {shipmentData.status === 'ready' ? 'Menunggu kurir mengambil tugas jemput.' : `${shipmentData.courierName ?? 'Kurir'} akan menjemput paket.`}
          </Text>
        )}
      </View>
      </KeyboardAware>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  flex: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg },
  card: { gap: Spacing.sm, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  cardTitle: { flexShrink: 1, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.md },
  noShrink: { flexShrink: 0 },
  party: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexShrink: 1 },
  warning: { color: Tone.warning.fg, fontFamily: FontFamily.medium, fontSize: FontSize.small, lineHeight: 19 },
  text: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  textStrong: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  itemBlock: { gap: Spacing.sm, paddingVertical: Spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  thumb: { width: 56, height: 56, borderRadius: Radius.sm, overflow: 'hidden', backgroundColor: Colors.primaryLight },
  thumbImage: { width: '100%', height: '100%' },
  itemName: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  itemTotal: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  done: { color: Colors.primary, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  outlineText: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  form: { gap: Spacing.sm },
  formActions: { flexDirection: 'row', gap: Spacing.sm },
  input: {
    minHeight: 48,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    color: Colors.text,
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    textAlignVertical: 'top',
  },
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: Spacing.xs },
  totalLabel: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  totalValue: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.heading },
  tracking: { marginTop: Spacing.sm, gap: Spacing.xs },
  sellerShare: { gap: Spacing.xs, marginTop: Spacing.xs, padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Colors.primaryLight },
  caption: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 17 },
  step: { flexDirection: 'row', gap: Spacing.md },
  stepRail: { width: 14, alignItems: 'center' },
  stepDot: { width: 12, height: 12, marginTop: Spacing.xs, borderRadius: 6, backgroundColor: Colors.border },
  stepDotActive: { backgroundColor: Colors.primary },
  stepLine: { flex: 1, width: 2, backgroundColor: Colors.border },
  stepBody: { flex: 1, paddingBottom: Spacing.md },
  footer: {
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.background,
  },
});
