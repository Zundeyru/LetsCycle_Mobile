import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { useAuth } from '@/context/AuthContext';
import { errorMessage, isAuthError } from '@/shared/errors';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useAppStore } from '@/store/appStore';

export default function LoginScreen() {
  const { login, sessionMessage, clearSessionMessage } = useAuth();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError('');
    clearSessionMessage();
    setLoading(true);
    try {
      // Setelah berhasil, route guard di _layout membuka layar asal (returnTo) atau Beranda.
      await login(email, password);
    } catch (requestError) {
      // Email belum dikonfirmasi: buka layar kode (kirim kode baru), bukan hanya pesan galat.
      if (isAuthError(requestError) && requestError.code === 'EMAIL_NOT_CONFIRMED') {
        router.push({ pathname: '/(auth)/verify', params: { email: email.trim(), resend: '1', ...(returnTo ? { returnTo } : {}) } });
        return;
      }
      setError(errorMessage(requestError, 'Tidak dapat masuk. Coba lagi.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            onPress={() => {
              // Dari layar sebelumnya (mis. tamu menekan aksi yang butuh akun): kembali ke sana.
              // Kalau tidak ada: ke layar awal (pilih Masuk / Daftar / Tamu), bukan langsung masuk sebagai tamu.
              if (router.canGoBack()) router.back();
              else router.replace(useAppStore.getState().guestMode ? '/(tabs)' : { pathname: '/(auth)/start', params: returnTo ? { returnTo } : {} });
            }}
            style={styles.back}>
            <MaterialCommunityIcons name="arrow-left" size={20} color={Colors.forest} />
          </Pressable>
          <View style={styles.brand}>
            <View style={styles.brandIcon}>
              <MaterialCommunityIcons name="recycle" size={24} color={Colors.primary} />
            </View>
            <Text style={styles.brandName}>LetCycle</Text>
          </View>
          <Text accessibilityRole="header" style={styles.title}>Senang melihatmu lagi.</Text>
          <Text style={styles.subtitle}>Masuk untuk melanjutkan langkah baikmu.</Text>
          {sessionMessage ? (
            <View accessibilityRole="alert" style={styles.notice}>
              <MaterialCommunityIcons name="information-outline" size={18} color={Colors.forest} />
              <Text style={styles.noticeText}>{sessionMessage}</Text>
            </View>
          ) : null}

          <View style={styles.form}>
            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="nama@email.com"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
            />
            <Input
              label="Kata sandi"
              value={password}
              onChangeText={setPassword}
              placeholder="Minimal 8 karakter, huruf & angka"
              secureTextEntry
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={() => void handleLogin()}
            />
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            <Button loading={loading} onPress={() => void handleLogin()} style={styles.submit}>
              Masuk ke akun
            </Button>
          </View>

          <View style={styles.registerPrompt}>
            <Text style={styles.promptText}>Belum punya akun?</Text>
            <Link href={{ pathname: '/(auth)/register', params: returnTo ? { returnTo } : {} }} asChild>
              <Pressable>
                <Text style={styles.registerLink}>Daftar sekarang</Text>
              </Pressable>
            </Link>
          </View>
          <Text style={styles.note}>Satu akun untuk LetCycle Web dan aplikasi mobile.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, paddingBottom: Spacing.xxl },
  back: { width: 44, height: 44, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, marginTop: Spacing.lg, padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Colors.primaryLight },
  noticeText: { flex: 1, color: Colors.forest, fontFamily: FontFamily.medium, fontSize: FontSize.small, lineHeight: 19 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: Spacing.section },
  brandIcon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  brandName: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  title: { marginTop: Spacing.xl, color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.hero, lineHeight: 41 },
  subtitle: { marginTop: Spacing.sm, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body },
  form: { gap: Spacing.lg, marginTop: Spacing.xxl },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
  submit: { marginTop: Spacing.sm },
  registerPrompt: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: Spacing.xl },
  promptText: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small },
  registerLink: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
  note: { marginTop: 'auto', paddingTop: Spacing.section, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, textAlign: 'center' },
});
