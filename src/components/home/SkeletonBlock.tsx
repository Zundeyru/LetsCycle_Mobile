import { useEffect } from 'react';
import { Animated, Platform, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

import { Colors } from '@/constants/theme';

/**
 * SATU animasi denyut untuk semua skeleton (Week 13). Sebelumnya tiap blok punya Animated.loop
 * sendiri: ±15 loop sekaligus saat Beranda dimuat, dan di web (tanpa native driver) semuanya
 * berjalan di thread JS. Sekarang loop hanya hidup selama ada skeleton yang tampil (dihitung).
 */
const pulse = new Animated.Value(1);
const loop = Animated.loop(
  Animated.sequence([
    Animated.timing(pulse, { toValue: 0.45, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
    Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
  ]),
);
let mounted = 0;

function useSharedPulse() {
  useEffect(() => {
    mounted += 1;
    if (mounted === 1) loop.start();
    return () => {
      mounted -= 1;
      if (mounted === 0) {
        loop.stop();
        pulse.setValue(1);
      }
    };
  }, []);
}

interface SkeletonBlockProps {
  width?: DimensionValue;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/** Kotak abu-hijau berdenyut pelan sebagai penanda konten yang sedang dimuat. */
export function SkeletonBlock({ width = '100%', height, radius = 8, style }: SkeletonBlockProps) {
  useSharedPulse();
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width, height, borderRadius: radius, backgroundColor: Colors.primarySoft, opacity: pulse }, style]}
    />
  );
}
