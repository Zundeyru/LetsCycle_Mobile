import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminGate } from '@/components/admin/AdminGate';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { StateView } from '@/components/common/StateView';
import { KeyboardAware } from '@/components/common/KeyboardAware';
import { Colors, FontFamily, FontSize, Radius, Spacing, MAX_FONT_SCALE } from '@/constants/theme';
import { useQuery } from '@/hooks/useQuery';
import { useResponsive } from '@/hooks/useResponsive';
import { AdminTpsService } from '@/lib/supabase/adminService';
import { showMessage } from '@/lib/ui/dialogs';
import { locationService } from '@/services/LocationService';
import { errorMessage } from '@/shared/errors';
import type { TpsInput } from '@/shared/types/admin';
import { AdminValidator } from '@/shared/validators/adminValidator';

const EMPTY: TpsInput = {
  name: '',
  type: 'bank_sampah',
  address: '',
  city: 'Malang',
  phone: '',
  latitude: '',
  longitude: '',
  openHours: '',
  acceptedWaste: '',
  geofenceRadiusM: '150',
  isActive: true,
};

export default function AdminTpsEditorScreen() {
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const isNew = idParam === 'new';
  const id = Number(idParam);
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAware>
      <ScreenHeader title={isNew ? 'Tambah lokasi' : 'Ubah lokasi'} fallbackHref="/admin/tps" />
      <AdminGate>{() => (isNew ? <Editor id={null} initial={EMPTY} /> : <Existing id={id} />)}</AdminGate>
      </KeyboardAware>
    </SafeAreaView>
  );
}

function Existing({ id }: { id: number }) {
  const valid = Number.isInteger(id) && id > 0;
  const tps = useQuery(valid ? `admin-tps-${id}` : null, (signal) => AdminTpsService.get(id, signal), 'Lokasi belum bisa dimuat.');
  if (tps.status === 'loading') return <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />;
  if (!valid || tps.status === 'error' || !tps.data) {
    return (
      <View style={styles.padded}>
        <StateView status={tps.status === 'error' ? 'error' : 'empty'} message={tps.status === 'error' ? tps.error : 'Lokasi tidak ditemukan.'} onRetry={tps.retry} />
      </View>
    );
  }
  return <Editor key={id} id={id} initial={tps.data} />;
}

function Editor({ id, initial }: { id: number | null; initial: TpsInput }) {
  const { contentMaxWidth } = useResponsive();
  const [form, setForm] = useState<TpsInput>(initial);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof TpsInput>(key: K, value: TpsInput[K]) => setForm((current) => ({ ...current, [key]: value }));

  /** Isi koordinat dari GPS saat admin berdiri di lokasi TPS (akurasi tinggi). */
  const fillFromGps = async () => {
    setLocating(true);
    setError('');
    try {
      const permission = await locationService.requestPermission();
      if (permission.status !== 'granted') {
        setError('Izin lokasi ditolak. Isi koordinat secara manual atau aktifkan izin lokasi.');
        return;
      }
      const position = await locationService.getPrecisePosition();
      setForm((current) => ({
        ...current,
        latitude: position.coords.latitude.toFixed(6),
        longitude: position.coords.longitude.toFixed(6),
      }));
      const accuracy = position.coords.accuracy;
      showMessage('Koordinat terisi', accuracy ? `Akurasi GPS ±${Math.round(accuracy)} m.` : 'Koordinat dari posisimu sekarang.');
    } catch (locationError) {
      setError(locationError instanceof Error ? locationError.message : 'Lokasi belum bisa diambil.');
    } finally {
      setLocating(false);
    }
  };

  const save = async () => {
    setError('');
    try {
      AdminValidator.tps(form);
    } catch (validationError) {
      setError(errorMessage(validationError, 'Data lokasi belum lengkap.'));
      return;
    }
    setSaving(true);
    try {
      await AdminTpsService.save(id, form);
      showMessage('Tersimpan', form.isActive ? 'Lokasi tampil di peta & daftar TPS.' : 'Lokasi disimpan (nonaktif, tidak tampil ke publik).');
      router.back();
    } catch (saveError) {
      setError(errorMessage(saveError, 'Gagal menyimpan lokasi.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: contentMaxWidth }]} keyboardShouldPersistTaps="handled">
      <Input label="Nama" value={form.name} onChangeText={(text) => set('name', text)} autoCapitalize="words" maxLength={120} />
      <Text style={styles.label}>Jenis</Text>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Jenis lokasi">
        {(['bank_sampah', 'tps'] as const).map((type) => (
          <Pressable
            key={type}
            accessibilityRole="radio"
            aria-checked={form.type === type}
            onPress={() => set('type', type)}
            style={[styles.chip, form.type === type && styles.chipSelected]}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.chipText, form.type === type && styles.chipTextSelected]}>{type === 'tps' ? 'TPS' : 'Bank sampah'}</Text>
          </Pressable>
        ))}
      </View>
      <Input label="Alamat" value={form.address} onChangeText={(text) => set('address', text)} autoCapitalize="sentences" maxLength={300} />
      <Input label="Kota" value={form.city} onChangeText={(text) => set('city', text)} autoCapitalize="words" maxLength={60} />
      <Input label="Telepon (opsional)" value={form.phone} onChangeText={(text) => set('phone', text)} keyboardType="phone-pad" maxLength={20} />

      <View style={styles.coords}>
        <View style={styles.flex}>
          <Input label="Latitude" value={form.latitude} onChangeText={(text) => set('latitude', text)} keyboardType="numbers-and-punctuation" placeholder="-7.966600" />
        </View>
        <View style={styles.flex}>
          <Input label="Longitude" value={form.longitude} onChangeText={(text) => set('longitude', text)} keyboardType="numbers-and-punctuation" placeholder="112.632600" />
        </View>
      </View>
      <Pressable accessibilityRole="button" disabled={locating} onPress={() => void fillFromGps()} style={styles.gpsButton}>
        {locating ? <ActivityIndicator color={Colors.primary} /> : <MaterialCommunityIcons name="crosshairs-gps" size={20} color={Colors.primary} />}
        <Text style={styles.gpsText}>{locating ? 'Mengambil posisi...' : 'Pakai posisi saya sekarang (GPS)'}</Text>
      </Pressable>

      <Input label="Jam buka" value={form.openHours} onChangeText={(text) => set('openHours', text)} placeholder="Senin–Sabtu 07.00–16.00" maxLength={100} />
      <Input
        label="Sampah yang diterima (pisahkan dengan koma)"
        value={form.acceptedWaste}
        onChangeText={(text) => set('acceptedWaste', text)}
        placeholder="Plastik PET, Kertas, Logam"
      />
      <Input
        label="Radius pengingat (meter, 50–5000)"
        value={form.geofenceRadiusM}
        onChangeText={(text) => set('geofenceRadiusM', text.replace(/[^\d]/g, ''))}
        keyboardType="number-pad"
        maxLength={4}
      />
      <View style={styles.switchRow}>
        <View style={styles.flex}>
          <Text style={styles.switchLabel}>Aktif</Text>
          <Text style={styles.hint}>Lokasi nonaktif tidak tampil di peta & daftar pengguna.</Text>
        </View>
        <Switch accessibilityLabel="Lokasi aktif" value={form.isActive} onValueChange={(value) => set('isActive', value)} trackColor={{ true: Colors.primary }} />
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Button loading={saving} onPress={() => void save()}>
        Simpan Lokasi
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  padded: { padding: Spacing.xl },
  loading: { marginTop: Spacing.section },
  flex: { flex: 1 },
  scroll: { width: '100%', alignSelf: 'center', padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.section },
  label: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  chips: { flexDirection: 'row', gap: Spacing.sm },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: Spacing.lg, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  chipSelected: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  chipText: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  chipTextSelected: { color: Colors.surface },
  coords: { flexDirection: 'row', gap: Spacing.md },
  gpsButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, borderRadius: Radius.sm, borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.primary },
  gpsText: { color: Colors.primary, fontFamily: FontFamily.semiBold, fontSize: FontSize.body },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.sm, backgroundColor: Colors.surface },
  switchLabel: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  hint: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
});
