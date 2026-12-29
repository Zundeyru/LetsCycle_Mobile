import { useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAware } from '@/components/common/KeyboardAware';
import { DepositForm } from '@/components/deposits/DepositForm';
import { DepositHistoryState } from '@/components/deposits/DepositHistoryState';
import { DepositLoginPrompt } from '@/components/deposits/DepositLoginPrompt';
import { DepositRow } from '@/components/deposits/DepositRow';
import { DepositSummaryCard } from '@/components/deposits/DepositSummaryCard';
import { DepositsTitleRow } from '@/components/deposits/DepositsTitleRow';
import { useDepositForm } from '@/components/deposits/useDepositForm';
import { LIST_PERFORMANCE } from '@/constants/listPerformance';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useDeposits } from '@/hooks/useDeposits';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { useResponsive } from '@/hooks/useResponsive';
import { useTpsLocations } from '@/hooks/useTpsLocations';
import { useWasteCategories } from '@/hooks/useWasteCategories';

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
      {user ? <DepositsContent key={user.id} userId={user.id} tpsParam={parseTpsId(tpsId)} focusRequest={focus ?? null} /> : <DepositLoginPrompt tpsId={parseTpsId(tpsId)} />}
      </KeyboardAware>
    </SafeAreaView>
  );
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
  const tps = useTpsLocations();
  const { form, weightInputRef } = useDepositForm({ userId, tpsParam, focusRequest, categories: wasteCategories.categories, addDeposit });
  const { isDesktop, contentMaxWidth, bottomInset } = useResponsive();
  // Week 12: kembali dari background > 60 detik -> ambil data setoran terbaru.
  useRefreshOnForeground(() => void refresh());

  const titleRow = <DepositsTitleRow busy={status === 'loading' || refreshing} refreshing={refreshing} onRefresh={() => void refresh()} />;

  const summaryAndForm = (
    <View>
      <DepositSummaryCard totalValue={summary.totalValue} totalKg={summary.totalKg} />
      <DepositForm form={form} weightInputRef={weightInputRef} adding={adding} wasteCategories={wasteCategories} tps={tps} />
    </View>
  );

  const historyTitle = (
    <Text style={[styles.sectionTitle, isDesktop && styles.sectionTitleDesktop]}>Riwayat setoran</Text>
  );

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
      ListEmptyComponent={<DepositHistoryState status={status} error={error} onRetry={() => void retry()} />}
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

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: Spacing.xl, paddingTop: Spacing.xl },
  listItems: { gap: Spacing.sm },
  footerLoader: { paddingVertical: Spacing.lg },
  desktopContainer: { flex: 1, paddingHorizontal: Spacing.xxl },
  desktopRow: { flex: 1, flexDirection: 'row', gap: Spacing.xl },
  formColumn: { width: 400, flexGrow: 0 },
  historyColumn: { flex: 1 },
  sectionTitleDesktop: { marginTop: Spacing.lg },
  sectionTitle: { marginTop: Spacing.xl, marginBottom: Spacing.sm, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
});
