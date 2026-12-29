import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, type Href } from 'expo-router';
import { useEffect, type ComponentProps } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useResponsive } from '@/hooks/useResponsive';
import { openNewDepositForm } from '@/lib/navigation/depositForm';
import { useAppStore } from '@/store/appStore';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/**
 * Animasi singkat (±1,6 dtk): botol plastik mengecil -> pot bertunas tumbuh -> centang muncul.
 * Pengaturan "kurangi gerakan" aktif -> langsung keadaan akhir, tanpa animasi.
 */
function UpcycleAnimation() {
  const reduceMotion = useReducedMotion();
  const bottle = useSharedValue(reduceMotion ? 0 : 1);
  const pot = useSharedValue(reduceMotion ? 1 : 0);
  const check = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) return;
    bottle.value = withDelay(250, withTiming(0, { duration: 420, easing: Easing.in(Easing.cubic) }));
    pot.value = withDelay(520, withSpring(1, { damping: 12, stiffness: 140 }));
    check.value = withDelay(1150, withSequence(withTiming(1.15, { duration: 220 }), withTiming(1, { duration: 160 })));
  }, [bottle, check, pot, reduceMotion]);

  const bottleStyle = useAnimatedStyle(() => ({ opacity: bottle.value, transform: [{ scale: 0.6 + bottle.value * 0.4 }, { rotate: `${(1 - bottle.value) * -25}deg` }] }));
  const potStyle = useAnimatedStyle(() => ({ opacity: pot.value, transform: [{ scale: 0.5 + pot.value * 0.5 }] }));
  const checkStyle = useAnimatedStyle(() => ({ opacity: Math.min(check.value, 1), transform: [{ scale: check.value }] }));

  return (
    <View style={styles.stage} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.layer, bottleStyle]}>
        <MaterialCommunityIcons name="bottle-soda-outline" size={64} color={Colors.primaryDark} />
      </Animated.View>
      <Animated.View style={[styles.layer, potStyle]}>
        <MaterialCommunityIcons name="sprout" size={40} color={Colors.primary} style={styles.sprout} />
        {/* Pot tanaman digambar (set ikon tidak punya pot tanaman; "pot" di sana berarti panci). */}
        <View style={styles.potRim} />
        <View style={styles.potBody} />
      </Animated.View>
      <Animated.View style={[styles.check, checkStyle]}>
        <MaterialCommunityIcons name="check-circle" size={34} color={Colors.primary} />
      </Animated.View>
    </View>
  );
}

const CHOICES: { title: string; hint: string; icon: IconName; go: () => void }[] = [
  {
    title: 'Catat setoran pertama',
    hint: 'Bawa sampah terpilah ke TPS, lalu catat di sini.',
    icon: 'recycle-variant',
    go: () => {
      router.replace('/(tabs)');
      openNewDepositForm();
    },
  },
  {
    title: 'Jelajahi Marketplace',
    hint: 'Lihat produk daur ulang dari toko-toko LetCycle.',
    icon: 'shopping-outline',
    go: () => router.replace('/(tabs)/marketplace'),
  },
  {
    title: 'Buka toko',
    hint: 'Jual karya daur ulangmu sendiri.',
    icon: 'storefront-outline',
    go: () => {
      router.replace('/(tabs)');
      router.push('/shop' as Href);
    },
  },
];

/**
 * Layar Selamat datang (Fase 1): muncul SEKALI setelah akun terkonfirmasi (kode atau tautan email).
 * Penandanya `welcomePendingFor` di store; route guard di _layout mengarahkan ke sini selama masih tertunda.
 */
export default function WelcomeScreen() {
  const { user } = useAuth();
  const { contentMaxWidth } = useResponsive();
  const setWelcomePendingFor = useAppStore((state) => state.setWelcomePendingFor);

  // Dibuka lewat tautan email: sesi sedang dibuat oleh AuthLinkHandler.
  if (!user) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centered]}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.waiting}>Menyiapkan akunmu…</Text>
        <Button variant="secondary" size="md" onPress={() => router.replace('/(auth)/login')}>
          Ke halaman masuk
        </Button>
      </SafeAreaView>
    );
  }

  const firstName = user.name.trim().split(/\s+/)[0] || 'kamu';
  const leave = (go: () => void) => {
    setWelcomePendingFor(null); // Tandai sudah dilihat SEBELUM pindah, agar guard tidak membuka layar ini lagi.
    go();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]}>
        <UpcycleAnimation />
        <Text accessibilityRole="header" style={styles.title}>
          Selamat datang di LetCycle, {firstName}!
        </Text>
        <Text style={styles.subtitle}>Akunmu sudah aktif. Mulai dari mana hari ini?</Text>

        <View style={styles.choices}>
          {CHOICES.map((choice) => (
            <Pressable
              key={choice.title}
              accessibilityRole="button"
              accessibilityLabel={`${choice.title}. ${choice.hint}`}
              onPress={() => leave(choice.go)}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              <View style={styles.cardIcon}>
                <MaterialCommunityIcons name={choice.icon} size={24} color={Colors.primaryDark} />
              </View>
              <View style={styles.cardCopy}>
                <Text style={styles.cardTitle}>{choice.title}</Text>
                <Text style={styles.cardHint}>{choice.hint}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={22} color={Colors.textMuted} />
            </Pressable>
          ))}
        </View>

        <Button variant="ghost" onPress={() => leave(() => router.replace('/(tabs)'))} style={styles.home}>
          Ke Beranda
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  centered: { alignItems: 'center', justifyContent: 'center', gap: Spacing.lg, padding: Spacing.xl },
  waiting: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.body },
  scroll: { flexGrow: 1, width: '100%', alignSelf: 'center', padding: Spacing.xl, justifyContent: 'center' },
  stage: { width: 132, height: 132, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill, backgroundColor: Colors.primarySoft },
  layer: { position: 'absolute', alignItems: 'center' },
  sprout: { marginBottom: -6 },
  potRim: { width: 58, height: 11, borderRadius: Radius.xs / 2, backgroundColor: Colors.primaryDark },
  // Trapesium: border atas tebal + sisi transparan -> badan pot menyempit ke bawah.
  potBody: {
    width: 50,
    height: 0,
    marginTop: 2,
    borderTopWidth: 32,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopColor: Colors.primary,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  check: { position: 'absolute', right: 6, bottom: 6, borderRadius: Radius.pill, backgroundColor: Colors.surface },
  title: { marginTop: Spacing.xl, color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.display, lineHeight: 32, textAlign: 'center' },
  subtitle: { marginTop: Spacing.sm, color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 21, textAlign: 'center' },
  choices: { gap: Spacing.md, marginTop: Spacing.xl },
  card: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    ...Shadow.sm,
  },
  pressed: { opacity: 0.8 },
  cardIcon: { width: 48, height: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primarySoft },
  cardCopy: { flex: 1, gap: 2 },
  cardTitle: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  cardHint: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  home: { marginTop: Spacing.lg, alignSelf: 'center' },
});
