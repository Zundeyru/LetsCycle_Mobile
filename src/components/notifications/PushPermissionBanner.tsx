import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, Radius, Spacing, Tone } from '@/constants/theme';
import { useRefreshOnForeground } from '@/hooks/useRefreshOnForeground';
import { openAppSettings } from '@/lib/device/openSettings';
import { PushDevice, type PushPermission } from '@/lib/notifications/push';
import { registerThisDevice } from '@/lib/notifications/pushRegistration';
import { logger } from '@/lib/logger';
import { useAppStore } from '@/store/appStore';

/**
 * Ajakan menyalakan notifikasi di layar Notifikasi. Muncul selama HP belum terdaftar untuk push, walaupun
 * dulu pernah menekan "Nanti" di lembar penjelasan izin. Ditolak permanen -> tombol membuka pengaturan HP.
 */
export function PushPermissionBanner() {
  const pushStatus = useAppStore((state) => state.pushStatus);
  const [permission, setPermission] = useState<PushPermission | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    if (!PushDevice.isSupported) return;
    PushDevice.permission()
      .then((result) => {
        setPermission(result);
        // Izin diberikan dari pengaturan HP lalu kembali ke aplikasi -> daftar otomatis.
        if (result.status === 'granted' && useAppStore.getState().pushStatus.state !== 'registered') void registerThisDevice();
      })
      .catch((error: unknown) => logger.warn('Izin notifikasi tidak dapat dibaca:', error));
  };
  useEffect(refresh, []);
  useRefreshOnForeground(refresh, 0);

  if (!PushDevice.isSupported || pushStatus.state === 'registered' || !permission) return null;

  const blocked = permission.status === 'denied' && !permission.canAskAgain;
  const tokenProblem = permission.status === 'granted' && (pushStatus.state === 'unsupported' || pushStatus.state === 'error');

  const enable = async () => {
    setBusy(true);
    try {
      if (blocked) {
        await openAppSettings();
        return;
      }
      const result = await PushDevice.request();
      setPermission(result);
      if (result.status === 'granted') await registerThisDevice();
    } catch (error) {
      logger.warn('Notifikasi tidak dapat diaktifkan:', error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card} accessibilityRole="summary">
      <View style={styles.head}>
        <MaterialCommunityIcons name="bell-ring-outline" size={22} color={Tone.warning.fg} />
        <Text style={styles.title}>{tokenProblem ? 'HP ini belum bisa menerima push' : 'Nyalakan notifikasi'}</Text>
      </View>
      <Text style={styles.text}>
        {tokenProblem
          ? `${'reason' in pushStatus ? pushStatus.reason : ''} Notifikasi tetap tersimpan di daftar ini.`
          : blocked
            ? 'Izin notifikasi LetCycle ditolak. Buka pengaturan HP → Notifikasi → izinkan, lalu kembali ke sini.'
            : 'Supaya kabar pesanan, kurir, dan berita muncul di HP walaupun aplikasi ditutup.'}
      </Text>
      {!tokenProblem && (
        <Button size="md" loading={busy} onPress={() => void enable()}>
          {blocked ? 'Buka pengaturan HP' : 'Izinkan notifikasi'}
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.sm, padding: Spacing.lg, marginHorizontal: Spacing.lg, marginTop: Spacing.sm, borderRadius: Radius.md, backgroundColor: Tone.warning.bg },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { flex: 1, color: Tone.warning.fg, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  text: { color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.small, lineHeight: 19 },
});
