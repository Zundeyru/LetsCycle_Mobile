import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, FontFamily, FontSize, Spacing, Tone, Shadow } from '@/constants/theme';
import { useToastStore } from '@/lib/ui/toast';

const DURATION_MS = 2800;
const ICON = { success: 'check-circle-outline', info: 'information-outline', error: 'alert-circle-outline' } as const;

/** Menampilkan toast terakhir di atas tab bar; hilang sendiri setelah ±3 detik. */
export function ToastHost() {
  const current = useToastStore((state) => state.current);
  const hide = useToastStore((state) => state.hide);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => hide(current.id), DURATION_MS);
    return () => clearTimeout(timer);
  }, [current, hide]);

  if (!current) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom: insets.bottom + 96 }]}>
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[styles.toast, current.kind === 'error' && styles.error]}>
        <MaterialCommunityIcons name={ICON[current.kind]} size={20} color={Colors.surface} />
        <Text style={styles.text}>{current.message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toast: {
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: 14,
    backgroundColor: Colors.teal,
    ...Shadow.md,
  },
  error: { backgroundColor: Tone.danger.fg },
  text: { flexShrink: 1, color: Colors.surface, fontFamily: FontFamily.medium, fontSize: FontSize.body, lineHeight: 20 },
});
