import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactElement } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PhotoSourceModal } from '@/components/account/PhotoSourceModal';
import { Button } from '@/components/common/Button';
import { wasteCategoryVisual } from '@/components/waste/wasteCategoryVisuals';
import { KeyboardAware } from '@/components/common/KeyboardAware';
import { LIST_PERFORMANCE } from '@/constants/listPerformance';
import { Colors, FontFamily, FontSize, Radius, Spacing, MAX_FONT_SCALE } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useDeposits } from '@/hooks/useDeposits';
import { useDraftAutosave } from '@/hooks/useDraftAutosave';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { useResponsive } from '@/hooks/useResponsive';
import { useTpsLocations } from '@/hooks/useTpsLocations';
import { useWasteCategories } from '@/hooks/useWasteCategories';
import { CapturedPhotoStore, useCapturedPhoto } from '@/lib/camera/capturedPhotoStore';
import { pickFromLibrary, takePhoto, type PickPhotosResult } from '@/lib/media/pickPhotos';
import { requireLogin } from '@/lib/navigation/returnTo';
import { showMessage } from '@/lib/ui/dialogs';
import { toast } from '@/lib/ui/toast';
import { formatKg, formatRupiah } from '@/shared/format';
import type { DepositDto } from '@/shared/types/deposits';
import { useAppStore, type DepositDraft } from '@/store/appStore';
import { logger } from '@/lib/logger';

/** `?tpsId=` dari tombol "Setor di sini" / banner geofence di layar Lokasi. */
function parseTpsId(value: string | undefined): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export default function DepositsScreen() {
  const { user } = useAuth();
  // `focus`: dari tombol "Catat setoran" di Beranda -> kolom berat langsung terfokus.
  const { tpsId, focus } = useLocalSearchParams<{ tpsId?: string; focus?: string }>();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <KeyboardAware>
      {/* key = user.id: state setoran selalu baru per akun (tidak tercampur setelah ganti akun). */}
      {user ? <DepositsContent key={user.id} userId={user.id} tpsParam={parseTpsId(tpsId)} focusRequest={focus ?? null} /> : <LoginPrompt tpsId={parseTpsId(tpsId)} />}
      </KeyboardAware>
    </SafeAreaView>
  );
}

function LoginPrompt({ tpsId }: { tpsId: number | null }) {
  return (
    <View style={[styles.container, styles.centered]}>
      <View style={styles.promptIcon}>
        <MaterialCommunityIcons name="scale-balance" size={32} color={Colors.primary} />
      </View>
      <Text accessibilityRole="header" style={styles.promptTitle}>Catat setoran sampahmu</Text>
      <Text style={styles.stateMessage}>Masuk untuk mencatat setoran dan melihat estimasi uang yang kamu kumpulkan.</Text>
      <Button onPress={() => requireLogin(tpsId ? `/deposits?tpsId=${tpsId}` : '/deposits')} style={styles.promptButton}>
        Masuk
      </Button>
    </View>
  );
}

function parseWeight(text: string): number {
  // Terima koma desimal ala Indonesia (2,5) maupun titik (2.5).
  return Number(text.replace(',', '.'));
}

function isEmptyDraft(draft: DepositDraft) {
  return !draft.weightText.trim() && !draft.note.trim();
}

function DepositsContent({ userId, tpsParam, focusRequest }: { userId: string; tpsParam: number | null; focusRequest: string | null }) {
  const {
    deposits,
    summary,
    status,
    error,
    refreshing,
    adding,
    updatingIds,
    loadingMore,
    refresh,
    retry,
    loadMore,
    addDeposit,
    toggleCompleted,
  } = useDeposits(userId);
  const wasteCategories = useWasteCategories();
  // Week 12: draf form dipulihkan dari AsyncStorage (per akun) dan disimpan otomatis.
  const [initialDraft] = useState(() => useAppStore.getState().depositDrafts[userId] ?? null);
  const saveDepositDraft = useAppStore((state) => state.saveDepositDraft);
  const [pickedCategoryId, setPickedCategoryId] = useState<number | null>(initialDraft?.categoryId ?? null);
  const [weightText, setWeightText] = useState(initialDraft?.weightText ?? '');
  const [note, setNote] = useState(initialDraft?.note ?? '');
  const [pickedPhotoUri, setPickedPhotoUri] = useState<string | null>(null);
  // Foto dari layar kamera (mis. goyangkan HP di Beranda -> jepret -> "Pakai untuk Setoran").
  const captured = useCapturedPhoto();
  const photoUri = pickedPhotoUri ?? captured?.uri ?? null;
  const clearPhoto = () => {
    setPickedPhotoUri(null);
    CapturedPhotoStore.set(null);
  };
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [draftRestored, setDraftRestored] = useState(!!initialDraft && !isEmptyDraft(initialDraft));
  const tps = useTpsLocations();
  // TPS terisi dari parameter; bila parameter berganti (tekan "Setor di sini" di TPS lain), ikut berganti.
  const [tpsLocationId, setTpsLocationId] = useState<number | null>(tpsParam ?? initialDraft?.tpsLocationId ?? null);
  useDraftAutosave<DepositDraft>({ categoryId: pickedCategoryId, weightText, tpsLocationId, note }, (draft) =>
    saveDepositDraft(userId, isEmptyDraft(draft) ? null : draft),
  );
  const [lastTpsParam, setLastTpsParam] = useState(tpsParam);
  if (tpsParam !== lastTpsParam) {
    setLastTpsParam(tpsParam);
    if (tpsParam !== null) setTpsLocationId(tpsParam);
  }
  const { isDesktop, contentMaxWidth, bottomInset } = useResponsive();
  const weightInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  // Setiap permintaan fokus baru (nilai `focus` berubah) -> fokuskan kolom berat.
  useEffect(() => {
    if (!focusRequest) return;
    const timer = setTimeout(() => weightInputRef.current?.focus(), 350);
    return () => clearTimeout(timer);
  }, [focusRequest]);
  // Week 12: kembali dari background > 60 detik -> ambil data setoran terbaru.
  useRefreshOnForeground(() => void refresh());

  // Default: kategori pertama dari database sampai pengguna memilih.
  const categoryId = pickedCategoryId ?? wasteCategories.categories[0]?.id ?? null;
  const selectedCategory = wasteCategories.categories.find((category) => category.id === categoryId);
  const weight = parseWeight(weightText);
  // Hanya pratinjau; nilai resmi dihitung database saat setoran dicatat.
  const preview =
    selectedCategory && Number.isFinite(weight) && weight > 0
      ? formatRupiah(Math.round(weight * selectedCategory.pricePerKg))
      : null;

  // Ringkasan dari query agregat (bukan dari halaman yang sudah dimuat saja).
  const earned = summary.totalValue;
  const totalKg = summary.totalKg;

  const handleAdd = async () => {
    const ok = await addDeposit(
      { categoryId: categoryId ?? undefined, weightKg: weight, tpsLocationId, note: note.trim() || undefined },
      photoUri ? { userId, uri: photoUri } : undefined,
    );
    if (ok) {
      toast.success('Setoran dicatat. Status: menunggu ditimbang.');
      setWeightText('');
      setNote('');
      clearPhoto();
      setDraftRestored(false);
      saveDepositDraft(userId, null);
    }
  };

  const handlePhoto = async (action: () => Promise<PickPhotosResult>) => {
    try {
      const result = await action();
      if (result.type === 'picked') setPickedPhotoUri(result.uris[0] ?? null);
      if (result.type === 'denied') showMessage('Izin ditolak', 'Izin kamera/galeri diperlukan untuk foto bukti sampah.');
    } catch (pickError) {
      logger.warn('Foto bukti tidak dapat dipilih:', pickError);
      showMessage('Foto', 'Kamera/galeri tidak dapat dibuka.');
    }
  };

  const titleRow = (
    <View style={styles.header}>
      <View style={styles.headerCopy}>
        <Text style={styles.eyebrow}>SETOR SAMPAH, DAPAT UANG</Text>
        <Text accessibilityRole="header" style={styles.title}>Setoran sampah</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Muat ulang daftar setoran"
        accessibilityHint="Mengambil data setoran terbaru dari server"
        disabled={status === 'loading' || refreshing}
        onPress={() => void refresh()}
        style={({ pressed }) => [styles.refreshButton, pressed && styles.pressed]}>
        {refreshing ? (
          <ActivityIndicator color={Colors.primary} />
        ) : (
          <MaterialCommunityIcons name="refresh" size={22} color={Colors.primary} />
        )}
      </Pressable>
    </View>
  );

  const summaryAndForm = (
    <View>
      <View style={styles.summary} accessible accessibilityLabel={`Sudah disetor ${formatKg(totalKg)}, estimasi ${formatRupiah(earned)}`}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Estimasi uang</Text>
          <Text style={styles.summaryValue}>{formatRupiah(earned)}</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Sudah disetor</Text>
          <Text style={styles.summaryValue}>{formatKg(totalKg)}</Text>
        </View>
      </View>

      <View style={styles.form}>
        <Text style={styles.formTitle}>Catat setoran baru</Text>
        {draftRestored && (
          <View style={styles.draftNotice}>
            <MaterialCommunityIcons name="content-save-outline" size={18} color={Colors.primary} />
            <Text style={styles.draftText}>Draf terakhir dipulihkan.</Text>
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                setWeightText('');
                setNote('');
                setDraftRestored(false);
                saveDepositDraft(userId, null);
              }}>
              <Text style={styles.inlineErrorAction}>Buang</Text>
            </Pressable>
          </View>
        )}
        {wasteCategories.status === 'loading' ? (
          <ActivityIndicator color={Colors.primary} />
        ) : wasteCategories.status === 'error' ? (
          <View style={styles.inlineError}>
            <Text accessibilityRole="alert" style={styles.inlineErrorText}>{wasteCategories.error}</Text>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={wasteCategories.retry}>
              <Text style={styles.inlineErrorAction}>Coba lagi</Text>
            </Pressable>
          </View>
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
                  onPress={() => setPickedCategoryId(category.id)}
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
          <View style={styles.inlineError}>
            <Text accessibilityRole="alert" style={styles.inlineErrorText}>{tps.error}</Text>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={tps.retry}>
              <Text style={styles.inlineErrorAction}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Lokasi setor">
            {[{ id: null, name: 'Belum ditentukan' }, ...tps.points].map((point) => {
              const selected = point.id === tpsLocationId;
              return (
                <Pressable
                  key={point.id ?? 'none'}
                  accessibilityRole="radio"
                  aria-checked={selected}
                  onPress={() => setTpsLocationId(point.id)}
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
            value={weightText}
            onChangeText={setWeightText}
            placeholder="Berat, mis. 2,5"
            placeholderTextColor={Colors.secondaryText}
            accessibilityLabel="Berat sampah dalam kilogram"
            keyboardType="decimal-pad"
            returnKeyType="done"
            onSubmitEditing={() => void handleAdd()}
            editable={!adding}
            maxLength={6}
            style={styles.input}
          />
          <Text style={styles.unit}>kg</Text>
        </View>
        <TextInput
          value={note}
          onChangeText={setNote}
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
              <Pressable accessibilityRole="button" hitSlop={8} onPress={clearPhoto}>
                <Text style={styles.inlineErrorAction}>Hapus foto</Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tambah foto bukti sampah (opsional)"
              disabled={adding}
              onPress={() => (Platform.OS === 'web' ? void handlePhoto(() => pickFromLibrary(1)) : setPhotoSheetOpen(true))}
              style={styles.photoButton}>
              <MaterialCommunityIcons name="camera-plus-outline" size={20} color={Colors.primary} />
              <Text style={styles.photoButtonText}>Foto bukti (opsional)</Text>
            </Pressable>
          )}
        </View>
        <PhotoSourceModal
          title="Foto bukti sampah"
          visible={photoSheetOpen}
          onClose={() => setPhotoSheetOpen(false)}
          onTakePhoto={() => void handlePhoto(takePhoto)}
          onPickFromGallery={() => void handlePhoto(() => pickFromLibrary(1))}
        />
        {selectedCategory ? (
          <Text style={styles.preview}>
            {preview ? `Estimasi: ${preview}` : `Harga ${formatRupiah(selectedCategory.pricePerKg)} / kg`}
          </Text>
        ) : null}
        <Button loading={adding} disabled={!weightText.trim() || categoryId === null} onPress={() => void handleAdd()}>
          Catat setoran
        </Button>
      </View>
    </View>
  );

  const historyTitle = (
    <Text style={[styles.sectionTitle, isDesktop && styles.sectionTitleDesktop]}>Riwayat setoran</Text>
  );

  const stateBox =
    status === 'loading' ? (
      <View style={styles.stateBox}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.stateTitle}>Memuat riwayat setoran...</Text>
      </View>
    ) : status === 'error' ? (
      <View style={styles.stateBox}>
        <MaterialCommunityIcons name="alert-circle-outline" size={34} color={Colors.danger} />
        <Text style={styles.stateTitle}>Gagal memuat setoran</Text>
        <Text accessibilityRole="alert" style={styles.stateMessage}>{error}</Text>
        <Button onPress={() => void retry()} style={styles.retryButton}>
          Coba Lagi
        </Button>
      </View>
    ) : null;

  const historyList = (header?: ReactElement) => (
    <FlatList
      {...LIST_PERFORMANCE}
      data={deposits}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <DepositRow deposit={item} updating={updatingIds.has(item.id)} onToggle={() => void toggleCompleted(item)} />
      )}
      ListHeaderComponent={header}
      onEndReached={() => void loadMore()}
      ListFooterComponent={loadingMore ? <ActivityIndicator color={Colors.primary} style={styles.footerLoader} /> : undefined}
      ListEmptyComponent={
        // Loading/error tampil DI DALAM daftar, jadi form di header tidak dipasang ulang saat data datang
        // (sebelumnya kolom berat kehilangan fokus & keyboard menutup ketika riwayat selesai dimuat).
        stateBox ?? (
          <View style={styles.stateBox}>
            <MaterialCommunityIcons name="recycle" size={34} color={Colors.primary} />
            <Text style={styles.stateTitle}>Belum ada setoran</Text>
            <Text style={styles.stateMessage}>Catat setoran pertamamu lewat form.</Text>
          </View>
        )
      }
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={Colors.primary} />}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.listItems,
        !isDesktop && styles.container,
        { maxWidth: isDesktop ? undefined : contentMaxWidth, paddingBottom: bottomInset },
      ]}
      showsVerticalScrollIndicator={false}
    />
  );

  // Desktop/laptop/Mac: dua kolom, form di kiri dan riwayat di kanan (masing-masing bisa di-scroll).
  if (isDesktop) {
    return (
      <View style={[styles.container, styles.desktopContainer, { maxWidth: contentMaxWidth }]}>
        {titleRow}
        <View style={styles.desktopRow}>
          <ScrollView
            style={styles.formColumn}
            contentContainerStyle={{ paddingBottom: bottomInset }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {summaryAndForm}
          </ScrollView>
          <View style={styles.historyColumn}>
            {historyTitle}
            {historyList()}
          </View>
        </View>
      </View>
    );
  }

  // HP/tablet: satu kolom; judul, ringkasan, dan form ikut ter-scroll bersama daftar.
  const header = (
    <View>
      {titleRow}
      {summaryAndForm}
      {historyTitle}
    </View>
  );

  // Selalu FlatList yang sama (loading/error lewat ListEmptyComponent) agar form tidak dipasang ulang.
  return historyList(header);
}

interface DepositRowProps {
  deposit: DepositDto;
  updating: boolean;
  onToggle(): void;
}

const STATUS_LABEL: Record<DepositDto['status'], string> = {
  scheduled: 'Menunggu ditimbang',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

function DepositRow({ deposit, updating, onToggle }: DepositRowProps) {
  const visual = wasteCategoryVisual(deposit.categoryName);
  const done = deposit.status === 'completed';
  const cancelled = deposit.status === 'cancelled';
  const date = new Date(deposit.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  const value = formatRupiah(deposit.estimatedValue);
  const meta = [formatKg(deposit.weightKg), date, deposit.tpsName, deposit.hasPhoto ? 'ada foto bukti' : null].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityRole="checkbox"
      aria-checked={done}
      aria-busy={updating}
      aria-disabled={cancelled}
      accessibilityLabel={`${deposit.categoryName} ${formatKg(deposit.weightKg)}, ${value}, ${STATUS_LABEL[deposit.status]}`}
      accessibilityHint={cancelled ? undefined : done ? 'Tandai menunggu ditimbang' : 'Tandai sudah disetor'}
      disabled={updating || cancelled}
      onPress={onToggle}
      style={({ pressed }) => [styles.row, done && styles.rowDone, cancelled && styles.rowCancelled, pressed && styles.pressed]}>
      <View style={[styles.rowIcon, { backgroundColor: visual.tint }]}>
        <MaterialCommunityIcons name={visual.icon} size={22} color={visual.color} />
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{deposit.categoryName}</Text>
        <Text style={styles.rowMeta}>{meta}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
      {updating ? (
        <ActivityIndicator size="small" color={Colors.primary} />
      ) : (
        <View style={[styles.statusPill, done && styles.statusPillDone, cancelled && styles.statusPillCancelled]}>
          <MaterialCommunityIcons
            name={done ? 'check-circle' : cancelled ? 'close-circle-outline' : 'clock-outline'}
            size={14}
            color={done ? Colors.surface : cancelled ? Colors.secondaryText : Colors.forest}
          />
          <Text style={[styles.statusText, done && styles.statusTextDone, cancelled && styles.statusTextCancelled]}>
            {STATUS_LABEL[deposit.status]}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: Spacing.xl, paddingTop: Spacing.xl },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, paddingBottom: 125 },
  listItems: { gap: Spacing.sm },
  footerLoader: { paddingVertical: Spacing.lg },
  desktopContainer: { flex: 1, paddingHorizontal: Spacing.xxl },
  desktopRow: { flex: 1, flexDirection: 'row', gap: Spacing.xl },
  formColumn: { width: 400, flexGrow: 0 },
  historyColumn: { flex: 1 },
  sectionTitleDesktop: { marginTop: Spacing.lg },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  headerCopy: { flex: 1 },
  eyebrow: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption, letterSpacing: 1.2 },
  title: { marginTop: Spacing.sm, color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.hero },
  refreshButton: {
    width: 48,
    height: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: Radius.md,
    backgroundColor: Colors.forest,
  },
  summaryItem: { flex: 1, gap: 2 },
  summaryDivider: { width: 1, alignSelf: 'stretch', marginHorizontal: Spacing.lg, backgroundColor: 'rgba(255,255,255,0.25)' },
  summaryLabel: { color: Colors.onDarkMuted, fontFamily: FontFamily.medium, fontSize: FontSize.caption },
  summaryValue: { color: Colors.surface, fontFamily: FontFamily.semiBold, fontSize: FontSize.heading },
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
  sectionTitle: { marginTop: Spacing.xl, marginBottom: Spacing.sm, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  row: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderLeftWidth: 4,
    borderLeftColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  rowDone: { borderLeftColor: Colors.primary },
  rowCancelled: { opacity: 0.7 },
  rowIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  rowMeta: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  rowValue: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primaryLight,
  },
  statusPillDone: { backgroundColor: Colors.primary },
  statusPillCancelled: { backgroundColor: Colors.border },
  statusText: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption },
  statusTextDone: { color: Colors.surface },
  statusTextCancelled: { color: Colors.secondaryText },
  stateBox: {
    minHeight: 200,
    marginTop: Spacing.sm,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
  },
  stateTitle: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title, textAlign: 'center' },
  stateMessage: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19, textAlign: 'center' },
  retryButton: { minWidth: 160 },
  promptIcon: {
    width: 72,
    height: 72,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
  },
  promptTitle: { color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.display, textAlign: 'center' },
  promptButton: { minWidth: 200, marginTop: Spacing.sm },
  pressed: { opacity: 0.75 },
});
