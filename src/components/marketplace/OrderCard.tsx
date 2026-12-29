import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { OrderStatusBadge } from '@/components/marketplace/OrderStatusBadge';
import { IMAGE_PLACEHOLDER } from '@/constants/images';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { formatRupiah } from '@/shared/format';
import type { OrderDto } from '@/shared/types/marketplace';

interface OrderCardProps {
  order: OrderDto;
  /** Nama pihak lain: nama toko (untuk pembeli) atau nama pembeli (untuk penjual). */
  counterpart: string;
  onPress(id: number): void;
}

export const OrderCard = memo(function OrderCard({ order, counterpart, onPress }: OrderCardProps) {
  const first = order.items[0];
  const more = order.items.length - 1;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Pesanan ${order.code}, ${counterpart}, total ${formatRupiah(order.total)}. Lihat detail`}
      onPress={() => onPress(order.id)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.top}>
        <Text style={styles.shop} numberOfLines={3}>
          {counterpart}
        </Text>
        <OrderStatusBadge status={order.status} style={styles.noShrink} />
      </View>
      {first && (
        <View style={styles.item}>
          <View style={styles.thumb}>
            {first.imageUrl ? <Image cachePolicy="memory-disk" placeholder={IMAGE_PLACEHOLDER} source={first.imageUrl} style={styles.thumbImage} contentFit="cover" /> : null}
          </View>
          <View style={styles.itemCopy}>
            <Text style={styles.itemName} numberOfLines={1}>
              {first.name}
            </Text>
            <Text style={styles.meta}>
              {first.qty} × {formatRupiah(first.price)}
              {more > 0 ? ` · +${more} produk lain` : ''}
            </Text>
          </View>
        </View>
      )}
      <View style={styles.bottom}>
        <Text style={styles.code}>
          {order.code}
          {order.paidWithSimulation ? ' · Simulasi' : ''}
        </Text>
        <Text style={styles.total}>{formatRupiah(order.total)}</Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { gap: Spacing.md, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface, boxShadow: '0px 4px 12px rgba(23, 51, 41, 0.06)' },
  pressed: { opacity: 0.85 },
  // Layar sempit: nama turun ke baris berikutnya (maks. 3) (bukan "Pembeli: Ma..."), label status tetap utuh.
  top: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  noShrink: { flexShrink: 0 },
  shop: { flex: 1, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  thumb: { width: 56, height: 56, borderRadius: Radius.sm, overflow: 'hidden', backgroundColor: Colors.primaryLight },
  thumbImage: { width: '100%', height: '100%' },
  itemCopy: { flex: 1, gap: 2 },
  itemName: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  meta: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  total: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
});
