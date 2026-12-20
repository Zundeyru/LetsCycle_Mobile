import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View, type DimensionValue } from 'react-native';

import { IMAGE_PLACEHOLDER } from '@/constants/images';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { formatRupiah } from '@/shared/format';
import type { ProductSummaryDto } from '@/shared/types/marketplace';

interface ProductCardProps {
  product: ProductSummaryDto;
  width: DimensionValue;
  /** tile = grid; row = daftar (gambar kiri, teks kanan). */
  variant?: 'tile' | 'row';
  onPress(id: number): void;
}

/** Kartu produk di grid. memo: FlatList tidak me-render ulang kartu yang datanya tidak berubah. */
export const ProductCard = memo(function ProductCard({ product, width, variant = 'tile', onPress }: ProductCardProps) {
  const row = variant === 'row';
  const soldOut = product.status === 'out_of_stock' || product.stock === 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${formatRupiah(product.price)}, ${product.shop.shopName}${soldOut ? ', stok habis' : ''}`}
      onPress={() => onPress(product.id)}
      style={({ pressed }) => [styles.card, row && styles.cardRow, { width }, pressed && styles.pressed]}>
      <View style={[styles.imageBox, row && styles.imageBoxRow]}>
        {product.imageUrl ? (
          <Image cachePolicy="memory-disk" placeholder={IMAGE_PLACEHOLDER}
            source={product.imageUrl}
            style={styles.image}
            contentFit="cover"
            transition={150}
            recyclingKey={String(product.id)}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <MaterialCommunityIcons name="image-off-outline" size={32} color={Colors.secondaryText} />
        )}
        {soldOut && <Text style={styles.soldOut}>Stok habis</Text>}
      </View>
      <View style={[styles.body, row && styles.bodyRow]}>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>
        <Text style={styles.price}>{formatRupiah(product.price)}</Text>
        <View style={styles.shopRow}>
          <MaterialCommunityIcons name="storefront-outline" size={13} color={Colors.secondaryText} />
          <Text style={styles.shop} numberOfLines={1}>
            {product.shop.shopCity ?? product.shop.shopName}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { borderRadius: Radius.md, backgroundColor: Colors.surface, overflow: 'hidden', boxShadow: '0px 4px 12px rgba(23, 51, 41, 0.07)' },
  cardRow: { flexDirection: 'row' },
  imageBoxRow: { width: 112, aspectRatio: 1 },
  bodyRow: { flex: 1, justifyContent: 'center' },
  pressed: { opacity: 0.85 },
  imageBox: { aspectRatio: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  image: { width: '100%', height: '100%' },
  soldOut: {
    position: 'absolute',
    left: Spacing.sm,
    top: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    backgroundColor: Colors.forest,
    color: Colors.surface,
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.caption,
  },
  body: { padding: Spacing.md, gap: Spacing.xs },
  name: { minHeight: 38, color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small, lineHeight: 19 },
  price: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  shop: { flex: 1, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
});
