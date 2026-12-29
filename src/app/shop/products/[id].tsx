import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { ProductPhotosField } from '@/components/shop/ProductPhotosField';
import { ShopGate } from '@/components/shop/ShopGate';
import { KeyboardAware } from '@/components/common/KeyboardAware';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone, MAX_FONT_SCALE } from '@/constants/theme';
import { useDraftAutosave } from '@/hooks/useDraftAutosave';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { ProductService } from '@/lib/supabase/productService';
import { SellerProductService } from '@/lib/supabase/sellerProductService';
import { ShippingService } from '@/lib/supabase/shippingService';
import { confirmAction, showMessage } from '@/lib/ui/dialogs';
import { errorMessage } from '@/shared/errors';
import { formatRupiah } from '@/shared/format';
import type { EditableProduct, ProductFormValues, ProductPhoto } from '@/shared/types/shop';
import { chargeableWeight, kgText, PACKAGE_PRESETS, presetFor, type PackageKey } from '@/shared/shipping';
import { ShopValidator } from '@/shared/validators/shopValidator';
import { useAppStore } from '@/store/appStore';
import { logger } from '@/lib/logger';

const EMPTY: ProductFormValues = { categoryId: null, name: '', description: '', price: '', stock: '1', weightGram: '', lengthCm: '', widthCm: '', heightCm: '', sku: '', publish: true };
const isEmptyDraft = (values: ProductFormValues) => !values.name.trim() && !values.description.trim() && !values.price.trim();

export default function ProductEditorScreen() {
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const isNew = idParam === 'new';
  const id = Number(idParam);
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAware>
      <ScreenHeader title={isNew ? 'Tambah produk' : 'Ubah produk'} fallbackHref="/shop/products" />
      <ShopGate>
        {(user) =>
          isNew ? (
            <ProductEditor userId={user.id} product={null} />
          ) : Number.isInteger(id) && id > 0 ? (
            <ExistingProduct userId={user.id} id={id} />
          ) : (
            <View style={styles.padded}>
              <StateView status="empty" message="Produk tidak ditemukan." onRetry={() => router.back()} />
            </View>
          )
        }
      </ShopGate>
      </KeyboardAware>
    </SafeAreaView>
  );
}

function ExistingProduct({ userId, id }: { userId: string; id: number }) {
  const product = useQuery(`edit-product-${id}`, (signal) => SellerProductService.get(userId, id, signal), 'Gagal memuat produk.');
  if (product.status === 'loading') return <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />;
  if (product.status === 'error' || !product.data) {
    return (
      <View style={styles.padded}>
        <StateView
          status={product.status === 'error' ? 'error' : 'empty'}
          message={product.status === 'error' ? product.error : 'Produk tidak ditemukan atau bukan milik tokomu.'}
          onRetry={product.retry}
        />
      </View>
    );
  }
  // key: form diisi ulang bila data produk dimuat ulang.
  return <ProductEditor key={product.data.id} userId={userId} product={product.data} />;
}

/** "Dihitung 2 kg" + alasannya. Sama dengan rumus database; angka ongkir tetap dihitung database saat checkout. */
function ChargeableWeightHint({ values, divisor }: { values: ProductFormValues; divisor: number | null }) {
  if (!divisor) return null;
  const gram = values.weightGram.trim() ? Number(values.weightGram) : null;
  const dims = [values.lengthCm, values.widthCm, values.heightCm].map((value) => Number(value.trim() || 0));
  const hasDims = dims.every((value) => value > 0);
  const w = chargeableWeight(gram, hasDims ? { lengthCm: dims[0], widthCm: dims[1], heightCm: dims[2] } : null, divisor);
  const volumeText = hasDims ? `berat volume ${kgText(w.volumeKg)} (${dims[0]}×${dims[1]}×${dims[2]} ÷ ${divisor.toLocaleString('id-ID')})` : 'tanpa ukuran kemasan';
  const reason =
    gram === null && !hasDims
      ? 'Isi berat dan kemasan; tanpa keduanya ongkir dihitung minimal 1 kg.'
      : w.basis === 'volume'
        ? `Kemasannya besar: ${volumeText} lebih berat dari timbangan ${kgText(w.actualKg)}, lalu dibulatkan ke atas.`
        : `Timbangan ${kgText(w.actualKg)} lebih berat dari ${volumeText}, lalu dibulatkan ke atas (minimal 1 kg).`;
  return (
    <View style={styles.chargeBox}>
      <Text style={styles.chargeTitle}>Dihitung {w.billableKg} kg per barang</Text>
      <Text style={styles.dimHint}>{reason}</Text>
    </View>
  );
}

function ProductEditor({ userId, product }: { userId: string; product: EditableProduct | null }) {
  const { contentMaxWidth } = useResponsive();
  const categories = useQuery('product-categories', ProductService.categories, 'Gagal memuat kategori.');
  // Week 12: draf "Tambah Produk" (hanya produk baru) dipulihkan dari AsyncStorage. Foto tidak ikut disimpan
  // karena berkas sementara kamera/galeri bisa sudah dihapus sistem saat aplikasi dibuka lagi.
  const [initialDraft] = useState(() => (product ? null : (useAppStore.getState().productDrafts[userId] ?? null)));
  const saveProductDraft = useAppStore((state) => state.saveProductDraft);
  // Draf lama (sebelum ada kolom ukuran dus) digabung dengan EMPTY agar kolom baru tidak undefined.
  const [values, setValues] = useState<ProductFormValues>(product?.values ?? (initialDraft ? { ...EMPTY, ...initialDraft } : EMPTY));
  const [draftRestored, setDraftRestored] = useState(!!initialDraft && !isEmptyDraft(initialDraft));
  useDraftAutosave(values, (draft) => {
    if (!product) saveProductDraft(userId, isEmptyDraft(draft) ? null : draft);
  });
  const [photos, setPhotos] = useState<ProductPhoto[]>(product?.photos ?? []);
  const [saving, setSaving] = useState<'save' | 'delete' | null>(null);
  const [error, setError] = useState('');
  const takenDown = product?.status === 'taken_down';
  const shipping = useQuery('shipping-settings', () => ShippingService.settings(), 'Gagal memuat pengaturan ongkir.');
  const [packageKey, setPackageKey] = useState<PackageKey>(() =>
    values.lengthCm || values.widthCm || values.heightCm ? presetFor(values.lengthCm, values.widthCm, values.heightCm) : 'custom',
  );
  const set = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => setValues((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setError('');
    try {
      ShopValidator.product(values, photos.length, { requireWeight: !product }); // Umpan balik cepat sebelum upload.
    } catch (validationError) {
      setError(errorMessage(validationError, 'Data produk belum lengkap.'));
      return;
    }
    setSaving('save');
    try {
      if (product) await SellerProductService.update(userId, product, values, photos);
      else {
        await SellerProductService.create(userId, values, photos);
        saveProductDraft(userId, null);
      }
      showMessage('Tersimpan', values.publish ? 'Produk tampil di Marketplace.' : 'Produk disimpan sebagai draf.');
      router.back();
    } catch (saveError) {
      logger.warn('Simpan produk gagal:', saveError);
      setError(errorMessage(saveError, 'Gagal menyimpan produk. Coba lagi.'));
    } finally {
      setSaving(null);
    }
  };

  const remove = async () => {
    if (!product) return;
    if (!(await confirmAction('Hapus produk', `Hapus "${product.values.name}" beserta fotonya? Riwayat pesanan tetap tersimpan.`, 'Hapus', true))) return;
    setSaving('delete');
    try {
      await SellerProductService.remove(product);
      router.back();
    } catch (removeError) {
      setError(errorMessage(removeError, 'Gagal menghapus produk.'));
    } finally {
      setSaving(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]} keyboardShouldPersistTaps="handled">
      {takenDown && (
        <Text style={styles.warning}>
          Produk ini diturunkan admin{product?.takedownReason ? `: ${product.takedownReason}` : ''}. Kamu masih bisa memperbaikinya, tetapi
          hanya admin yang bisa menampilkannya lagi.
        </Text>
      )}
      {draftRestored && (
        <View style={styles.draftNotice}>
          <Text style={styles.draftText}>Draf terakhir dipulihkan (foto perlu dipilih lagi).</Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => {
              setValues(EMPTY);
              setDraftRestored(false);
              saveProductDraft(userId, null);
            }}>
            <Text style={styles.draftAction}>Buang</Text>
          </Pressable>
        </View>
      )}
      <ProductPhotosField photos={photos} onChange={setPhotos} disabled={saving !== null} />

      <Text style={styles.label}>Kategori</Text>
      {categories.status === 'error' ? (
        <Pressable accessibilityRole="button" onPress={categories.retry}>
          <Text style={styles.error}>{categories.error} Ketuk untuk coba lagi.</Text>
        </Pressable>
      ) : (
        <View style={styles.chips} accessibilityRole="radiogroup">
          {(categories.data ?? []).map((category) => {
            const selected = values.categoryId === category.id;
            return (
              <Pressable
                key={category.id}
                accessibilityRole="radio"
                aria-checked={selected}
                onPress={() => set('categoryId', category.id)}
                style={[styles.chip, selected && styles.chipSelected]}>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.chipText, selected && styles.chipTextSelected]}>{category.name}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <Input label="Nama produk" value={values.name} onChangeText={(text) => set('name', text)} autoCapitalize="sentences" maxLength={100} />
      <Input
        label="Deskripsi"
        value={values.description}
        onChangeText={(text) => set('description', text)}
        autoCapitalize="sentences"
        multiline
        maxLength={2000}
        placeholder="Bahan, ukuran, kondisi, cara perawatan (min. 10 karakter)"
      />
      <View style={styles.twoCols}>
        <View style={styles.flex}>
          <Input label="Harga (Rp)" value={values.price} onChangeText={(text) => set('price', text.replace(/[^\d]/g, ''))} keyboardType="number-pad" maxLength={9} />
          {shipping.data && Number(values.price) > 0 ? (
            <Text style={styles.dimHint}>
              Biaya admin {shipping.data.adminFeePercent.toLocaleString('id-ID')}% (−
              {formatRupiah(Math.round((Number(values.price) * shipping.data.adminFeePercent) / 100))}) · Kamu terima{' '}
              {formatRupiah(Number(values.price) - Math.round((Number(values.price) * shipping.data.adminFeePercent) / 100))} per barang
            </Text>
          ) : null}
        </View>
        <View style={styles.flex}>
          <Input label="Stok" value={values.stock} onChangeText={(text) => set('stock', text.replace(/[^\d]/g, ''))} keyboardType="number-pad" maxLength={6} />
        </View>
      </View>
      <View style={styles.twoCols}>
        <View style={styles.flex}>
          <Input
            label={product ? 'Berat (gram)' : 'Berat (gram) — wajib'}
            value={values.weightGram}
            onChangeText={(text) => set('weightGram', text.replace(/[^\d]/g, ''))}
            keyboardType="number-pad"
            maxLength={6}
          />
        </View>
        <View style={styles.flex}>
          <Input label="SKU (opsional)" value={values.sku} onChangeText={(text) => set('sku', text)} autoCapitalize="characters" maxLength={30} />
        </View>
      </View>
      {/* Kemasan & penjelasan berat: lebar penuh agar pilihan tidak tertumpuk. */}
      <View style={styles.packageSection}>
        <Text style={styles.dimTitle}>Kemasan</Text>
        <View style={styles.packages} accessibilityRole="radiogroup">
          {[...PACKAGE_PRESETS, { key: 'custom' as const, label: 'Ukuran sendiri', lengthCm: 0, widthCm: 0, heightCm: 0 }].map((preset) => {
            const selected = packageKey === preset.key;
            return (
              <Pressable
                key={preset.key}
                accessibilityRole="radio"
                aria-checked={selected}
                accessibilityLabel={preset.key === 'custom' ? 'Ukuran sendiri' : `Kemasan ${preset.label} ${preset.lengthCm} kali ${preset.widthCm} kali ${preset.heightCm} sentimeter`}
                onPress={() => {
                  setPackageKey(preset.key);
                  if (preset.key !== 'custom') {
                    setValues((current) => ({ ...current, lengthCm: String(preset.lengthCm), widthCm: String(preset.widthCm), heightCm: String(preset.heightCm) }));
                  }
                }}
                style={[styles.packageChip, selected && styles.packageChipSelected]}>
                <Text style={[styles.packageLabel, selected && styles.packageLabelSelected]}>{preset.label}</Text>
                {preset.key !== 'custom' && (
                  <Text style={[styles.packageSize, selected && styles.packageLabelSelected]}>
                    {preset.lengthCm}×{preset.widthCm}×{preset.heightCm} cm
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
        {packageKey === 'custom' && (
          <View style={styles.dimRow}>
            {(['lengthCm', 'widthCm', 'heightCm'] as const).map((key, index) => (
              <View key={key} style={styles.dimCell}>
                <Input
                  label={['Panjang (cm)', 'Lebar (cm)', 'Tinggi (cm)'][index]}
                  value={values[key]}
                  onChangeText={(text) => set(key, text.replace(/[^\d]/g, ''))}
                  keyboardType="number-pad"
                  maxLength={3}
                />
              </View>
            ))}
          </View>
        )}
        <ChargeableWeightHint values={values} divisor={shipping.data?.volumetricDivisor ?? null} />
      </View>

      {!takenDown && (
        <View style={styles.switchRow}>
          <View style={styles.flex}>
            <Text style={styles.switchLabel}>Tampilkan di Marketplace</Text>
            <Text style={styles.hint}>Matikan untuk menyimpan sebagai draf.</Text>
          </View>
          <Switch
            accessibilityLabel="Tampilkan di Marketplace"
            value={values.publish}
            onValueChange={(value) => set('publish', value)}
            trackColor={{ true: Colors.primary }}
          />
        </View>
      )}

      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Button loading={saving === 'save'} disabled={saving !== null} onPress={() => void save()}>
        {product ? 'Simpan Perubahan' : 'Simpan Produk'}
      </Button>
      {product && (
        <Button variant="light" loading={saving === 'delete'} disabled={saving !== null} onPress={() => void remove()}>
          Hapus Produk
        </Button>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  packageSection: { gap: Spacing.sm },
  packages: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  packageChip: { minWidth: 96, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  packageChipSelected: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  packageLabel: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
  packageLabelSelected: { color: Colors.primary },
  packageSize: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  chargeBox: { gap: 2, padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Colors.primaryLight },
  chargeTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  dimTitle: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  dimRow: { flexDirection: 'row', gap: Spacing.sm },
  dimCell: { flex: 1 },
  dimHint: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 17 },
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  flex: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.section },
  label: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: Spacing.lg, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  chipSelected: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  chipText: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  chipTextSelected: { color: Colors.surface },
  twoCols: { flexDirection: 'row', gap: Spacing.md },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Colors.surface },
  switchLabel: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  hint: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  warning: { padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Tone.danger.bg, color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
  draftNotice: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Colors.primaryLight },
  draftText: { flex: 1, color: Colors.forest, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  draftAction: { color: Colors.danger, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
});
