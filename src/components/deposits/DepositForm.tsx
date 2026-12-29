import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { PhotoSourceModal } from '@/components/account/PhotoSourceModal';
import { Button } from '@/components/common/Button';
import { wasteCategoryVisual } from '@/components/waste/wasteCategoryVisuals';
import { Colors, FontFamily, FontSize, MAX_FONT_SCALE, Radius, Spacing } from '@/constants/theme';
import type { useTpsLocations } from '@/hooks/useTpsLocations';
import type { useWasteCategories } from '@/hooks/useWasteCategories';
import { pickFromLibrary, takePhoto } from '@/lib/media/pickPhotos';
import { formatRupiah } from '@/shared/format';

import type { DepositFormState, WeightInputRef } from './useDepositForm';

interface DepositFormProps {
  form: DepositFormState;
  weightInputRef: WeightInputRef;
  adding: boolean;
  wasteCategories: ReturnType<typeof useWasteCategories>;
  tps: ReturnType<typeof useTpsLocations>;
}

/** Kartu "Catat setoran baru": jenis sampah, lokasi setor, berat, catatan, foto bukti. */
export function DepositForm({ form, weightInputRef, adding, wasteCategories, tps }: DepositFormProps) {
  const { categoryId, selectedCategory, preview, photoUri } = form;
  return (
    <View style={styles.form}>
      <Text style={styles.formTitle}>Catat setoran baru</Text>
      {form.draftRestored && (
        <View style={styles.draftNotice}>
          <MaterialCommunityIcons name="content-save-outline" size={18} color={Colors.primary} />
          <Text style={styles.draftText}>Draf terakhir dipulihkan.</Text>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={form.discardDraft}>
            <Text style={styles.inlineErrorAction}>Buang</Text>
          </Pressable>
        </View>
      )}
      {wasteCategories.status === 'loading' ? (
        <ActivityIndicator color={Colors.primary} />
      ) : wasteCategories.status === 'error' ? (
        <InlineError message={wasteCategories.error} onRetry={wasteCategories.retry} />
      ) : (
        <View style={styles.chips} accessibilityRole="radiogroup">
          {wasteCategories.categories.map((category) => {
            const selected = category.id === categoryId;
            const visual = wasteCategoryVisual(category.name);
            return (
              <Pressable
                key={category.id}
                accessibilityRole="radio"
                aria-checked={selected}
                accessibilityLabel={`${category.name}, ${formatRupiah(category.pricePerKg)} per kilogram`}
                onPress={() => form.setPickedCategoryId(category.id)}
                style={[styles.chip, selected && styles.chipSelected]}>
                <MaterialCommunityIcons name={visual.icon} size={18} color={selected ? Colors.surface : visual.color} />
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.chipText, selected && styles.chipTextSelected]}>{category.name}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <Text style={styles.fieldLabel}>Lokasi setor (opsional)</Text>
      {tps.status === 'loading' ? (
        <ActivityIndicator color={Colors.primary} />
      ) : tps.status === 'error' ? (
        <InlineError message={tps.error} onRetry={tps.retry} />
      ) : (
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Lokasi setor">
          {[{ id: null, name: 'Belum ditentukan' }, ...tps.points].map((point) => {
            const selected = point.id === form.tpsLocationId;
            return (
              <Pressable
                key={point.id ?? 'none'}
                accessibilityRole="radio"
                aria-checked={selected}
                onPress={() => form.setTpsLocationId(point.id)}
                style={[styles.chip, selected && styles.chipSelected]}>
                <MaterialCommunityIcons
                  name={point.id === null ? 'map-marker-question-outline' : 'map-marker-outline'}
                  size={18}
                  color={selected ? Colors.surface : Colors.primary}
                />
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.chipText, selected && styles.chipTextSelected]}>{point.name}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <View style={styles.weightRow}>
        <TextInput
          ref={weightInputRef}
          value={form.weightText}
          onChangeText={form.setWeightText}
          placeholder="Berat, mis. 2,5"
          placeholderTextColor={Colors.secondaryText}
          accessibilityLabel="Berat sampah dalam kilogram"
          keyboardType="decimal-pad"
          returnKeyType="done"
          onSubmitEditing={() => void form.submit()}
          editable={!adding}
          maxLength={6}
          style={styles.input}
        />
        <Text style={styles.unit}>kg</Text>
      </View>
      <TextInput
        value={form.note}
        onChangeText={form.setNote}
        placeholder="Catatan (opsional), mis. botol sudah dicuci"
        placeholderTextColor={Colors.secondaryText}
        accessibilityLabel="Catatan setoran"
        editable={!adding}
        maxLength={300}
        style={styles.noteInput}
      />
      <View style={styles.photoRow}>
        {photoUri ? (
          <>
            <Image source={photoUri} style={styles.photoThumb} contentFit="cover" accessibilityLabel="Foto bukti sampah" />
            <Pressable accessibilityRole="button" hitSlop={8} onPress={form.clearPhoto}>
              <Text style={styles.inlineErrorAction}>Hapus foto</Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tambah foto bukti sampah (opsional)"
            disabled={adding}
            onPress={() => (Platform.OS === 'web' ? void form.handlePhoto(() => pickFromLibrary(1)) : form.setPhotoSheetOpen(true))}
            style={styles.photoButton}>
            <MaterialCommunityIcons name="camera-plus-outline" size={20} color={Colors.primary} />
            <Text style={styles.photoButtonText}>Foto bukti (opsional)</Text>
          </Pressable>
        )}
      </View>
      <PhotoSourceModal
        title="Foto bukti sampah"
        visible={form.photoSheetOpen}
        onClose={() => form.setPhotoSheetOpen(false)}
        onTakePhoto={() => void form.handlePhoto(takePhoto)}
        onPickFromGallery={() => void form.handlePhoto(() => pickFromLibrary(1))}
      />
      {selectedCategory ? (
        <Text style={styles.preview}>
          {preview ? `Estimasi: ${preview}` : `Harga ${formatRupiah(selectedCategory.pricePerKg)} / kg`}
        </Text>
      ) : null}
      <Button loading={adding} disabled={!form.weightText.trim() || categoryId === null} onPress={() => void form.submit()}>
        Catat setoran
      </Button>
    </View>
  );
}

function InlineError({ message, onRetry }: { message: string | null; onRetry(): void }) {
  return (
    <View style={styles.inlineError}>
      <Text accessibilityRole="alert" style={styles.inlineErrorText}>{message}</Text>
      <Pressable accessibilityRole="button" hitSlop={8} onPress={onRetry}>
        <Text style={styles.inlineErrorAction}>Coba lagi</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.md, marginTop: Spacing.lg, padding: Spacing.lg, borderRadius: Radius.md, backgroundColor: Colors.surface },
  formTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  draftNotice: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.sm, borderRadius: Radius.sm, backgroundColor: Colors.primaryLight },
  draftText: { flex: 1, color: Colors.forest, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  noteInput: { minHeight: 48, paddingHorizontal: Spacing.md, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border, color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.body },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  photoThumb: { width: 64, height: 64, borderRadius: Radius.sm },
  photoButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md, borderRadius: Radius.sm, borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.primary },
  photoButtonText: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
  fieldLabel: { color: Colors.secondaryText, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  chipSelected: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  chipText: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  chipTextSelected: { color: Colors.surface },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  input: {
    flex: 1,
    minHeight: 50,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    color: Colors.text,
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
  },
  unit: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  preview: { color: Colors.primary, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  inlineError: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  inlineErrorText: { flex: 1, color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
  inlineErrorAction: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
});
