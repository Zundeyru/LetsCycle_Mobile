import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import type { ComponentProps } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { safeReturnTo } from '@/lib/navigation/returnTo';
import { useAppStore } from '@/store/appStore';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const HIGHLIGHTS: { icon: IconName; text: string }[] = [
  { icon: 'recycle', text: 'Catat setoran sampah' },
  { icon: 'storefront-outline', text: 'Belanja produk daur ulang' },
  { icon: 'map-marker-radius-outline', text: 'Temukan TPS terdekat' },
];

/**
 * Layar awal saat belum masuk: pilih Masuk, Daftar, atau lihat-lihat dulu sebagai tamu.
 * Pilihan "tamu" diingat sampai logout; Masuk/Daftar membuka formulirnya masing-masing.
 */
export default function StartScreen() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const setGuestMode = useAppStore((state) => state.setGuestMode);
  const params = returnTo ? { returnTo } : {};

  const browseAsGuest = () => {
    setGuestMode(true);
    router.replace(safeReturnTo(returnTo) ?? '/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.brand}>
          <View style={styles.brandIcon}>
            <MaterialCommunityIcons name="recycle" size={24} color={Colors.primary} />
          </View>
          <Text style={styles.brandName}>LetCycle</Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <MaterialCommunityIcons name="leaf" size={34} color={Colors.surface} />
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            Ubah sampah jadi manfaat.
          </Text>
          <Text style={styles.subtitle}>Satu akun untuk LetCycle Web dan aplikasi mobile.</Text>
          <View style={styles.highlights}>
            {HIGHLIGHTS.map((item) => (
              <View key={item.text} style={styles.highlight}>
                <MaterialCommunityIcons name={item.icon} size={18} color={Colors.lime} />
                <Text style={styles.highlightText}>{item.text}</Text>
              </View>
            ))}
          </View>
        </View>

        <Text style={styles.question}>Mau mulai dari mana?</Text>
        <View style={styles.actions}>
          <Button onPress={() => router.push({ pathname: '/(auth)/login', params })}>Masuk</Button>
          <Button variant="secondary" onPress={() => router.push({ pathname: '/(auth)/register', params })}>
            Daftar akun baru
          </Button>
          <View style={styles.dividerRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.divider} />
            <Text style={styles.dividerText}>atau</Text>
            <View style={styles.divider} />
          </View>
          <Button variant="light" onPress={browseAsGuest} style={styles.guest} accessibilityHint="Membuka beranda tanpa akun">
            Lihat-lihat dulu sebagai tamu
          </Button>
          <Text style={styles.note}>
            Tamu bisa melihat produk, berita, dan lokasi TPS. Untuk berbelanja, berjualan, atau mencatat setoran, kamu perlu akun.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, paddingBottom: Spacing.xxl },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: Spacing.lg },
  brandIcon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  brandName: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  hero: { gap: Spacing.sm, marginTop: Spacing.xl, padding: Spacing.xl, borderRadius: Radius.lg, backgroundColor: Colors.forest },
  heroIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary },
  title: { marginTop: Spacing.sm, color: Colors.surface, fontFamily: FontFamily.heading, fontSize: FontSize.hero, lineHeight: 38 },
  subtitle: { color: Colors.onDarkMuted, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
  highlights: { gap: Spacing.sm, marginTop: Spacing.sm },
  highlight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  highlightText: { color: Colors.surface, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  question: { marginTop: Spacing.xl, color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  actions: { gap: Spacing.md, marginTop: Spacing.md },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  divider: { flex: 1, height: 1, backgroundColor: Colors.border },
  dividerText: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  guest: { borderWidth: 1, borderColor: Colors.border },
  note: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 17, textAlign: 'center' },
});
