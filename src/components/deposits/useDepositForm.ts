import { useEffect, useRef, useState, type ComponentRef } from 'react';
import type { TextInput } from 'react-native';

import { useDraftAutosave } from '@/hooks/useDraftAutosave';
import type { useWasteCategories } from '@/hooks/useWasteCategories';
import { CapturedPhotoStore, useCapturedPhoto } from '@/lib/camera/capturedPhotoStore';
import { logger } from '@/lib/logger';
import type { PickPhotosResult } from '@/lib/media/pickPhotos';
import { showMessage } from '@/lib/ui/dialogs';
import { toast } from '@/lib/ui/toast';
import { formatRupiah } from '@/shared/format';
import type { useDeposits } from '@/hooks/useDeposits';
import { useAppStore, type DepositDraft } from '@/store/appStore';

function parseWeight(text: string): number {
  // Terima koma desimal ala Indonesia (2,5) maupun titik (2.5).
  return Number(text.replace(',', '.'));
}

function isEmptyDraft(draft: DepositDraft) {
  return !draft.weightText.trim() && !draft.note.trim();
}

interface Options {
  userId: string;
  tpsParam: number | null;
  focusRequest: string | null;
  categories: ReturnType<typeof useWasteCategories>['categories'];
  addDeposit: ReturnType<typeof useDeposits>['addDeposit'];
}

/** State form "Catat setoran baru": draf tersimpan per akun, foto bukti, TPS dari parameter, dan fokus kolom berat. */
export function useDepositForm({ userId, tpsParam, focusRequest, categories, addDeposit }: Options) {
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
  const weightInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  // Setiap permintaan fokus baru (nilai `focus` berubah) -> fokuskan kolom berat.
  useEffect(() => {
    if (!focusRequest) return;
    const timer = setTimeout(() => weightInputRef.current?.focus(), 350);
    return () => clearTimeout(timer);
  }, [focusRequest]);

  // Default: kategori pertama dari database sampai pengguna memilih.
  const categoryId = pickedCategoryId ?? categories[0]?.id ?? null;
  const selectedCategory = categories.find((category) => category.id === categoryId);
  const weight = parseWeight(weightText);
  // Hanya pratinjau; nilai resmi dihitung database saat setoran dicatat.
  const preview =
    selectedCategory && Number.isFinite(weight) && weight > 0
      ? formatRupiah(Math.round(weight * selectedCategory.pricePerKg))
      : null;

  const submit = async () => {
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

  const discardDraft = () => {
    setWeightText('');
    setNote('');
    setDraftRestored(false);
    saveDepositDraft(userId, null);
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

  // Ref dikembalikan terpisah dari state (aturan React Compiler: objek berisi ref tidak boleh dibaca saat render).
  const form = {
    categoryId,
    selectedCategory,
    preview,
    setPickedCategoryId,
    weightText,
    setWeightText,
    note,
    setNote,
    tpsLocationId,
    setTpsLocationId,
    photoUri,
    clearPhoto,
    handlePhoto,
    photoSheetOpen,
    setPhotoSheetOpen,
    draftRestored,
    discardDraft,
    submit,
  };
  return { form, weightInputRef };
}

export type DepositFormState = ReturnType<typeof useDepositForm>['form'];
export type WeightInputRef = ReturnType<typeof useDepositForm>['weightInputRef'];
