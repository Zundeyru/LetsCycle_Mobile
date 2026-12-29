import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { requireLogin } from '@/lib/navigation/returnTo';

/** Tamu di tab Setoran: ajakan masuk (kembali ke Setoran, dengan TPS yang sama bila ada). */
export function DepositLoginPrompt({ tpsId }: { tpsId: number | null }) {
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

const styles = StyleSheet.create({
  container: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: Spacing.xl, paddingTop: Spacing.xl },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, paddingBottom: 125 },
  promptIcon: {
    width: 72,
    height: 72,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
  },
  promptTitle: { color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.display, textAlign: 'center' },
  stateMessage: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19, textAlign: 'center' },
  promptButton: { minWidth: 200, marginTop: Spacing.sm },
});
