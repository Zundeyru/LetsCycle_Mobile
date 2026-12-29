import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useNetInfo } from '@react-native-community/netinfo';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OtpCodeInput } from '@/components/auth/OtpCodeInput';
import { Button } from '@/components/common/Button';
import { KeyboardAware } from '@/components/common/KeyboardAware';
import { EMAIL_OTP_LENGTH } from '@/constants/env';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { errorMessage } from '@/shared/errors';

/** Jeda minimal sebelum boleh meminta kode baru (Supabase juga membatasi pengiriman email). */
const RESEND_COOLDOWN_S = 60;
const MIN_CODE_LENGTH = 6;

/**
 * Layar kode konfirmasi email (Fase 1). Dibuka setelah daftar, atau saat login dengan email yang
 * belum dikonfirmasi (`?resend=1` -> kode baru langsung dikirim). Setelah kode benar, sesi aktif dan
 * route guard membuka layar Selamat datang.
 */
export default function VerifyEmailScreen() {
  const { verifySignupCode, resendSignupCode } = useAuth();
  const params = useLocalSearchParams<{ email?: string; returnTo?: string; resend?: string }>();
  const email = (params.email ?? '').trim();
  const { isConnected } = useNetInfo();
  const offline = isConnected === false;

  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [cooldown, setCooldown] = useState(params.resend === '1' ? 0 : RESEND_COOLDOWN_S);
  const [resending, setResending] = useState(false);
  /** Kode terakhir yang sudah dikirim, agar kode yang sama tidak diverifikasi dua kali. */
  const lastSubmitted = useRef<string | null>(null);
  const autoResendDone = useRef(false);

  // Hitung mundur tombol "Kirim ulang kode".
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const resend = async (automatic = false) => {
    if (!email || resending) return;
    setResending(true);
    setError('');
    try {
      await resendSignupCode(email);
      setInfo(automatic ? `Kode baru sudah dikirim ke ${email}.` : 'Kode baru sudah dikirim. Cek juga folder spam.');
      setCode('');
      lastSubmitted.current = null;
      setCooldown(RESEND_COOLDOWN_S);
    } catch (resendError) {
      setInfo('');
      setError(errorMessage(resendError, 'Kode belum bisa dikirim ulang. Coba lagi sebentar lagi.'));
      setCooldown(RESEND_COOLDOWN_S);
    } finally {
      setResending(false);
    }
  };

  // Dari login dengan email belum terkonfirmasi: kode lama mungkin sudah kedaluwarsa -> kirim yang baru.
  useEffect(() => {
    if (params.resend !== '1' || autoResendDone.current || !email) return;
    autoResendDone.current = true;
    void resend(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya sekali saat layar dibuka
  }, []);

  const submit = async (value: string) => {
    if (verifying || value.length < MIN_CODE_LENGTH || lastSubmitted.current === value) return;
    if (offline) {
      setError('Koneksi bermasalah. Periksa jaringan lalu coba lagi.');
      return;
    }
    lastSubmitted.current = value;
    setVerifying(true);
    setError('');
    setInfo('');
    try {
      await verifySignupCode(email, value);
      // Berhasil: sesi aktif, route guard di _layout membuka /welcome.
    } catch (verifyError) {
      setError(errorMessage(verifyError, 'Kode belum bisa diperiksa. Coba lagi.'));
    } finally {
      setVerifying(false);
    }
  };

  const handleChange = (digits: string) => {
    const pasted = digits.length - code.length > 1;
    setCode(digits);
    setError('');
    // Otomatis dikirim saat lengkap, atau saat kode ditempel sekaligus (panjang 6–10).
    if (digits.length === EMAIL_OTP_LENGTH || (pasted && digits.length >= MIN_CODE_LENGTH)) void submit(digits);
  };

  const changeEmail = () =>
    router.replace({ pathname: '/(auth)/register', params: { email, ...(params.returnTo ? { returnTo: params.returnTo } : {}) } });

  if (!email) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.scroll}>
          <Text accessibilityRole="header" style={styles.title}>Email belum diketahui</Text>
          <Text style={styles.subtitle}>Masuk atau daftar lagi untuk menerima kode konfirmasi.</Text>
          <Button onPress={() => router.replace('/(auth)/login')} style={styles.action}>
            Ke halaman masuk
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAware>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali ke halaman masuk"
            onPress={() => router.replace('/(auth)/login')}
            style={styles.back}>
            <MaterialCommunityIcons name="arrow-left" size={20} color={Colors.forest} />
          </Pressable>

          <View style={styles.icon}>
            <MaterialCommunityIcons name="email-fast-outline" size={34} color={Colors.primaryDark} />
          </View>
          <Text accessibilityRole="header" style={styles.title}>Masukkan kode konfirmasi</Text>
          <Text style={styles.subtitle}>
            Kami mengirim kode {EMAIL_OTP_LENGTH} digit ke <Text style={styles.email}>{email}</Text>. Ketik atau tempel kodenya di
            bawah.
          </Text>

          <OtpCodeInput value={code} onChange={handleChange} length={EMAIL_OTP_LENGTH} disabled={verifying} hasError={!!error} />

          {offline ? <Text style={styles.offline}>Kamu sedang offline. Sambungkan internet untuk memeriksa kode.</Text> : null}
          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}
          {info ? (
            <Text accessibilityLiveRegion="polite" style={styles.info}>
              {info}
            </Text>
          ) : null}

          <Button
            loading={verifying}
            disabled={code.length < MIN_CODE_LENGTH || offline}
            onPress={() => {
              lastSubmitted.current = null; // Tombol manual boleh mengulang kode yang sama.
              void submit(code);
            }}
            style={styles.action}>
            Konfirmasi akun
          </Button>

          <View style={styles.links}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={cooldown > 0 ? `Kirim ulang kode tersedia dalam ${cooldown} detik` : 'Kirim ulang kode'}
              disabled={cooldown > 0 || resending}
              onPress={() => void resend()}
              hitSlop={8}
              style={styles.linkButton}>
              <Text style={[styles.link, (cooldown > 0 || resending) && styles.linkDisabled]}>
                {resending ? 'Mengirim…' : cooldown > 0 ? `Kirim ulang kode (${cooldown} dtk)` : 'Kirim ulang kode'}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={changeEmail} hitSlop={8} style={styles.linkButton}>
              <Text style={styles.link}>Ganti email</Text>
            </Pressable>
          </View>

          <Text style={styles.hint}>
            Tidak menemukan emailnya? Cek folder spam/promosi. Kamu juga bisa menekan tombol di email itu; aplikasi akan
            terbuka otomatis.
          </Text>
        </ScrollView>
      </KeyboardAware>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, paddingBottom: Spacing.xxl },
  back: { width: 44, height: 44, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight },
  icon: { width: 64, height: 64, marginTop: Spacing.xl, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primarySoft },
  title: { marginTop: Spacing.lg, color: Colors.forest, fontFamily: FontFamily.heading, fontSize: FontSize.display, lineHeight: 32 },
  subtitle: { marginTop: Spacing.sm, color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 21 },
  email: { color: Colors.text, fontFamily: FontFamily.semiBold },
  offline: { marginTop: Spacing.lg, color: Colors.closed, fontFamily: FontFamily.medium, fontSize: FontSize.small, textAlign: 'center' },
  error: { marginTop: Spacing.lg, color: Colors.danger, fontFamily: FontFamily.medium, fontSize: FontSize.small, lineHeight: 19, textAlign: 'center' },
  info: { marginTop: Spacing.lg, color: Colors.primaryDark, fontFamily: FontFamily.medium, fontSize: FontSize.small, textAlign: 'center' },
  action: { marginTop: Spacing.xl },
  links: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md, marginTop: Spacing.lg },
  linkButton: { minHeight: 44, justifyContent: 'center' },
  link: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  linkDisabled: { color: Colors.textMuted },
  hint: { marginTop: Spacing.lg, color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 18, textAlign: 'center' },
});
