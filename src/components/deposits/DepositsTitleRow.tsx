import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';

/** Judul layar Setoran + tombol muat ulang. */
export function DepositsTitleRow({ busy, refreshing, onRefresh }: { busy: boolean; refreshing: boolean; onRefresh(): void }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerCopy}>
        <Text style={styles.eyebrow}>SETOR SAMPAH, DAPAT UANG</Text>
        <Text accessibilityRole="header" style={styles.title}>Setoran sampah</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Muat ulang daftar setoran"
        accessibilityHint="Mengambil data setoran terbaru dari server"
        disabled={busy}
        onPress={onRefresh}
        style={({ pressed }) => [styles.refreshButton, pressed && styles.pressed]}>
        {refreshing ? (
          <ActivityIndicator color={Colors.primary} />
        ) : (
          <MaterialCommunityIcons name="refresh" size={22} color={Colors.primary} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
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
  pressed: { opacity: 0.75 },
});
