import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useNetInfo } from '@react-native-community/netinfo';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FontFamily, FontSize, Spacing, Tone } from '@/constants/theme';

/**
 * Banner global saat perangkat offline (Week 14). Hanya tampil bila NetInfo YAKIN tidak ada koneksi
 * (`isConnected === false`), bukan saat statusnya belum diketahui (null) ketika aplikasi baru dibuka.
 */
export function OfflineBanner() {
  const { isConnected } = useNetInfo();
  const insets = useSafeAreaInsets();
  if (isConnected !== false) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.banner, { paddingTop: insets.top + 6 }]}>
      <MaterialCommunityIcons name="wifi-off" size={18} color={Tone.warning.fg} />
      <Text style={styles.text} maxFontSizeMultiplier={1.4}>
        Kamu sedang offline. Data mungkin belum terbaru.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    backgroundColor: Tone.warning.bg,
  },
  text: { flexShrink: 1, color: Tone.warning.fg, fontFamily: FontFamily.medium, fontSize: FontSize.small },
});
