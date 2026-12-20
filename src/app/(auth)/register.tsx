import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { Input, type TextInputRef } from '@/components/common/Input';
import { useAuth } from '@/context/AuthContext';
import { AppStrings } from '@/constants/strings';
import { errorMessage } from '@/shared/errors';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';

export default function RegisterScreen() {
  const { register } = useAuth();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  /** Email tujuan konfirmasi, bila project Supabase mewajibkan konfirmasi email. */
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);

  const emailRef = useRef<TextInputRef>(null);
  const passwordRef = useRef<TextInputRef>(null);
  const confirmRef = useRef<TextInputRef>(null);

  const handleRegister = async () => {
    setError('');
    setLoading(true);
    try {
      const result = await register(name, email, password, confirmation);
      // Tanpa konfirmasi email, sesi langsung aktif dan route guard membuka Beranda / layar asal.
      if (result.needsEmailConfirmation) setConfirmEmail(email.trim());
    } catch (requestError) {
      setError(errorMessage(requestError, 'Tidak dapat membuat akun. Coba lagi.'));
    } finally {
      setLoading(false);
    }
  };

  const loginHref = { pathname: '/(auth)/login' as const, params: returnTo ? { returnTo } : {} };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
            style={styles.back}>
            <MaterialCommunityIcons name="arrow-left" size={20} color={Colors.forest} />
          </Pressable>
          <View style={styles.brand}>
            <View style={styles.brandIcon}>
              <MaterialCommunityIcons name="recycle" size={24} color={Colors.primary} />
            </View>
            <Text style={styles.brandName}>LetCycle</Text>
          </View>

          {confirmEmail ? (
            <View style={styles.confirm}>
              <MaterialCommunityIcons name="email-check-outline" size={40} color={Colors.primary} />
              <Text accessibilityRole="header" style={styles.title}>Cek email kamu.</Text>
              <Text style={styles.subtitle}>
                Kami mengirim tautan konfirmasi ke {confirmEmail}. Buka tautannya, lalu masuk dengan akun barumu.
              </Text>
              <Button onPress={() => router.replace(loginHref)} style={styles.submit}>
                Ke halaman masuk
              </Button>
            </View>
          ) : (
            <>
              <Text accessibilityRole="header" style={styles.title}>Mulai langkah baikmu.</Text>
              <Text style={styles.subtitle}>Buat akun dan tumbuhkan manfaat dari sampah.</Text>

              <View style={styles.form}>
                <Input label="Nama lengkap" value={name} onChangeText={setName} placeholder="Nama kamu" autoCapitalize="words" textContentType="name" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => emailRef.current?.focus()} />
                <Input ref={emailRef} label="Email" value={email} onChangeText={setEmail} placeholder="nama@email.com" keyboardType="email-address" textContentType="emailAddress" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordRef.current?.focus()} />
                <Input ref={passwordRef} label="Kata sandi" value={password} onChangeText={setPassword} placeholder="Minimal 8 karakter, huruf & angka" secureTextEntry textContentType="newPassword" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => confirmRef.current?.focus()} />
                <Input ref={confirmRef} label="Konfirmasi kata sandi" value={confirmation} onChangeText={setConfirmation} placeholder="Ketik ulang kata sandi" secureTextEntry textContentType="newPassword" returnKeyType="done" onSubmitEditing={() => void handleRegister()} />
                {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
                <Button loading={loading} onPress={() => void handleRegister()} style={styles.submit}>
                  Buat akun
                </Button>
              </View>

              <Text style={styles.notice}>{AppStrings.storageNotice}</Text>
              <View style={styles.loginPrompt}>
                <Text style={styles.promptText}>Sudah punya akun?</Text>
                <Link href={loginHref} asChild>
                  <Pressable accessibilityRole="link" hitSlop={8}>
                    <Text style={styles.loginLink}>Masuk</Text>
                  </Pressable>
                </Link>
              </View>
            </>
          )}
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
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: Spacing.xl },
  brandIcon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  brandName: { color: Colors.forest, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  title: { marginTop: Spacing.lg, color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.hero, lineHeight: 39 },
  subtitle: { marginTop: Spacing.sm, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 21 },
  form: { gap: Spacing.lg, marginTop: Spacing.xl },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
  submit: { marginTop: Spacing.sm },
  confirm: { marginTop: Spacing.xl, gap: Spacing.sm },
  notice: { marginTop: Spacing.lg, color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 18, textAlign: 'center' },
  loginPrompt: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: Spacing.lg },
  promptText: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.small },
  loginLink: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.small },
});
