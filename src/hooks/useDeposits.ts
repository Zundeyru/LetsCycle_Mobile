import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Platform } from 'react-native';

import { PAGE_SIZE } from '@/constants/listPerformance';
import type { ContributionSummary } from '@/lib/home/homeDataSource';
import { DepositService } from '@/lib/supabase/depositService';
import { isAuthError } from '@/shared/errors';
import type { CreateDepositRequest, DepositDto } from '@/shared/types/deposits';
import { DepositValidator } from '@/shared/validators/depositValidator';
import { logger } from '@/lib/logger';

export type DepositsStatus = 'loading' | 'success' | 'error';

const EMPTY_SUMMARY: ContributionSummary = { totalKg: 0, count: 0, totalValue: 0 };

function messageOf(error: unknown): string {
  return isAuthError(error) ? error.message : 'Terjadi kesalahan. Silakan coba lagi.';
}

/** Alert.alert tidak berfungsi di web, jadi pakai window.alert di sana. */
function showErrorAlert(title: string, message: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n${message}`);
  else Alert.alert(title, message);
}

/** Gabungkan halaman baru tanpa duplikat (setoran baru di atas menggeser offset halaman berikutnya). */
function appendUnique(current: DepositDto[], next: DepositDto[]): DepositDto[] {
  const seen = new Set(current.map((item) => item.id));
  return [...current, ...next.filter((item) => !seen.has(item.id))];
}

/**
 * Catatan setoran sampah milik user yang login, di tabel Supabase deposits (GET, POST, PATCH).
 * Week 13: riwayat dimuat PER HALAMAN (PAGE_SIZE) lewat onEndReached; ringkasan (kg & estimasi)
 * diambil dari query agregat setoran `completed`, jadi tetap benar walau belum semua halaman dimuat.
 */
export function useDeposits(userId: string) {
  const [deposits, setDeposits] = useState<DepositDto[]>([]);
  const [summary, setSummary] = useState<ContributionSummary>(EMPTY_SUMMARY);
  const [status, setStatus] = useState<DepositsStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [updatingIds, setUpdatingIds] = useState<ReadonlySet<string>>(new Set());
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const nextPageRef = useRef(1);

  /** Halaman pertama + ringkasan (paralel). Hanya mengubah state setelah await. */
  const fetchInto = useCallback(
    async (controller: AbortController, mode: 'initial' | 'refresh') => {
      try {
        const [firstPage, totals] = await Promise.all([
          DepositService.page(0, PAGE_SIZE, controller.signal),
          DepositService.completedSummary(userId, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setDeposits(firstPage.items);
        setHasMore(firstPage.hasMore);
        nextPageRef.current = 1;
        setSummary(totals);
        setStatus('success');
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(messageOf(loadError));
        if (mode === 'refresh') showErrorAlert('Gagal memuat ulang', messageOf(loadError));
        else setStatus('error');
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null;
          setRefreshing(false);
        }
      }
    },
    [userId],
  );

  // Pola Week 8: fungsi async di dalam useEffect; cleanup AbortController membatalkan request bila layar ditutup.
  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    const fetchData = async () => {
      await fetchInto(controller, 'initial');
    };
    void fetchData();
    return () => controller.abort();
  }, [fetchInto]);

  /** Dipanggil dari tombol (Muat ulang / Coba Lagi), bukan dari effect. */
  const loadDeposits = useCallback(
    async (mode: 'initial' | 'refresh') => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      if (mode === 'refresh') setRefreshing(true);
      else setStatus('loading');
      setError(null);
      await fetchInto(controller, mode);
    },
    [fetchInto],
  );

  const refresh = useCallback(() => loadDeposits('refresh'), [loadDeposits]);
  const retry = useCallback(() => loadDeposits('initial'), [loadDeposits]);

  /** onEndReached: muat halaman berikutnya (tidak berjalan bila sedang memuat / sudah habis). */
  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || status !== 'success' || controllerRef.current) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoadingMore(true);
    try {
      const page = await DepositService.page(nextPageRef.current, PAGE_SIZE, controller.signal);
      if (controller.signal.aborted) return;
      nextPageRef.current += 1;
      setDeposits((current) => appendUnique(current, page.items));
      setHasMore(page.hasMore);
    } catch (loadError) {
      if (!controller.signal.aborted) logger.warn('Halaman setoran berikutnya gagal dimuat:', loadError);
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, status]);

  /** Mengembalikan true bila berhasil, agar layar bisa mengosongkan form. */
  const addDeposit = useCallback(async (input: Partial<CreateDepositRequest>, photo?: { userId: string; uri: string }): Promise<boolean> => {
    let body: CreateDepositRequest;
    try {
      // Validasi di client hanya untuk umpan balik cepat; database tetap memvalidasi ulang.
      body = DepositValidator.validateCreate({ ...input });
    } catch (validationError) {
      showErrorAlert('Data belum lengkap', messageOf(validationError));
      return false;
    }

    setAdding(true);
    try {
      const created = await DepositService.create(body, photo);
      setDeposits((current) => [created, ...current]);
      setStatus('success');
      return true;
    } catch (addError) {
      showErrorAlert('Gagal mencatat setoran', messageOf(addError));
      return false;
    } finally {
      setAdding(false);
    }
  }, []);

  const toggleCompleted = useCallback(async (deposit: DepositDto) => {
    if (deposit.status === 'cancelled') return; // Setoran batal tidak bisa diaktifkan lagi oleh user.
    const nextStatus = deposit.status === 'completed' ? 'scheduled' : 'completed';
    const setLocalStatus = (value: DepositDto['status']) =>
      setDeposits((current) => current.map((item) => (item.id === deposit.id ? { ...item, status: value } : item)));
    /** Ringkasan ikut berubah: +1 setoran selesai saat ditandai selesai, -1 saat dikembalikan. */
    const adjustSummary = (sign: 1 | -1) =>
      setSummary((current) => ({
        totalKg: current.totalKg + sign * deposit.weightKg,
        count: current.count + sign,
        totalValue: current.totalValue + sign * deposit.estimatedValue,
      }));
    const sign = nextStatus === 'completed' ? 1 : -1;

    // Optimistic update: status & ringkasan langsung berubah, lalu dikembalikan bila server gagal.
    setLocalStatus(nextStatus);
    adjustSummary(sign);
    setUpdatingIds((current) => new Set(current).add(deposit.id));
    try {
      await DepositService.setStatus(deposit.id, nextStatus);
    } catch (toggleError) {
      setLocalStatus(deposit.status);
      adjustSummary(sign === 1 ? -1 : 1);
      showErrorAlert('Gagal mengubah status', messageOf(toggleError));
    } finally {
      setUpdatingIds((current) => {
        const next = new Set(current);
        next.delete(deposit.id);
        return next;
      });
    }
  }, []);

  return {
    deposits,
    summary,
    status,
    error,
    refreshing,
    adding,
    updatingIds,
    hasMore,
    loadingMore,
    refresh,
    retry,
    loadMore,
    addDeposit,
    toggleCompleted,
  };
}
