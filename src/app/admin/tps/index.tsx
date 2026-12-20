import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminGate } from '@/components/admin/AdminGate';
import { Button } from '@/components/common/Button';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { LIST_PERFORMANCE } from '@/constants/listPerformance';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone, MAX_FONT_SCALE } from '@/constants/theme';
import { useQuery } from '@/hooks/useQuery';
import { useReloadOnRefocus } from '@/hooks/useReloadOnRefocus';
import { useResponsive } from '@/hooks/useResponsive';
import { AdminTpsService } from '@/lib/supabase/adminService';
import { TPS_TYPE_LABEL } from '@/shared/types/tps';

const openEditor = (id: number | 'new') => router.push({ pathname: '/admin/tps/[id]', params: { id: String(id) } });

export default function AdminTpsScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Lokasi TPS" fallbackHref="/admin" />
      <AdminGate>{() => <TpsList />}</AdminGate>
    </SafeAreaView>
  );
}

function TpsList() {
  const { contentMaxWidth } = useResponsive();
  const tps = useQuery('admin-tps', AdminTpsService.list, 'Lokasi TPS belum bisa dimuat.');
  const { reload } = tps;
  useReloadOnRefocus(reload);

  if (tps.status === 'loading') return <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />;
  if (tps.status === 'error') {
    return (
      <View style={styles.padded}>
        <StateView status="error" message={tps.error} onRetry={tps.retry} />
      </View>
    );
  }
  return (
    <View style={[styles.container, { maxWidth: contentMaxWidth }]}>
      <FlatList
        {...LIST_PERFORMANCE}
        data={tps.data ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, ${item.isActive ? 'aktif' : 'nonaktif'}. Ubah lokasi`}
            onPress={() => openEditor(item.id)}
            style={({ pressed }) => [styles.row, !item.isActive && styles.inactive, pressed && styles.pressed]}>
            <MaterialCommunityIcons name={item.type === 'bank_sampah' ? 'piggy-bank-outline' : 'delete-variant'} size={22} color={Colors.primary} />
            <View style={styles.flex}>
              <Text style={styles.title}>{item.name}</Text>
              <Text style={styles.meta}>
                {TPS_TYPE_LABEL[item.type]} · {item.address}, {item.city}
              </Text>
            </View>
            {!item.isActive && <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={styles.badge}>Nonaktif</Text>}
          </Pressable>
        )}
        ListEmptyComponent={<Text style={styles.empty}>Belum ada lokasi.</Text>}
      />
      <View style={styles.footer}>
        <Button onPress={() => openEditor('new')}>+ Tambah Lokasi</Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1, width: '100%', alignSelf: 'center' },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  flex: { flex: 1, gap: 2 },
  list: { gap: Spacing.sm, padding: Spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.md, backgroundColor: Colors.surface },
  inactive: { opacity: 0.6 },
  pressed: { opacity: 0.85 },
  title: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  meta: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  badge: { paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.pill, overflow: 'hidden', backgroundColor: Tone.draft.bg, color: Tone.draft.fg, fontFamily: FontFamily.semiBold, fontSize: FontSize.caption },
  empty: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body, textAlign: 'center', marginTop: Spacing.xl },
  footer: { padding: Spacing.lg, borderTopWidth: 1, borderTopColor: Colors.border, backgroundColor: Colors.surface },
});
