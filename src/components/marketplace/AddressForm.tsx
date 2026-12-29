import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { Button } from '@/components/common/Button';
import { Input, type TextInputRef } from '@/components/common/Input';
import { CityPicker } from '@/components/location/CityPicker';
import { LocationPicker } from '@/components/location/LocationPicker';
import { Colors, FontFamily, FontSize, Radius, Spacing, MAX_FONT_SCALE } from '@/constants/theme';
import { CityService } from '@/lib/supabase/cityService';
import { errorMessage } from '@/shared/errors';
import type { CityDto } from '@/shared/types/cities';
import type { AddressDto, AddressInput } from '@/shared/types/marketplace';
import { MarketplaceValidator } from '@/shared/validators/marketplaceValidator';

interface AddressFormProps {
  initial?: AddressDto;
  /** Disembunyikan untuk alamat pertama (otomatis menjadi alamat utama). */
  showDefaultToggle: boolean;
  onSubmit(input: AddressInput): Promise<void>;
  onCancel?(): void;
}

const LABELS = ['Rumah', 'Kantor', 'Kos'];

export function AddressForm({ initial, showDefaultToggle, onSubmit, onCancel }: AddressFormProps) {
  const phoneRef = useRef<TextInputRef>(null);
  const addressRef = useRef<TextInputRef>(null);
  const [form, setForm] = useState<AddressInput>({
    label: initial?.label ?? 'Rumah',
    recipient: initial?.recipient ?? '',
    phone: initial?.phone ?? '',
    fullAddress: initial?.fullAddress ?? '',
    city: initial?.city ?? '',
    cityCode: initial?.cityCode ?? null,
    pin: initial?.pin ?? null,
    isDefault: initial?.isDefault ?? false,
  });
  /** Kota terpilih (objek lengkap) untuk memulai peta dari pusat kota. */
  const [city, setCity] = useState<CityDto | null>(null);
  const [pickingPin, setPickingPin] = useState(false);
  const legacyCity = initial && !initial.cityCode ? initial.city : undefined;

  // Alamat tersimpan yang sudah punya kode kota: muat data kotanya (untuk memulai peta dari pusat kota).
  useEffect(() => {
    if (!initial?.cityCode) return;
    let active = true;
    void CityService.byCode(initial.cityCode)
      .then((found) => active && found && setCity((current) => current ?? found))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [initial?.cityCode]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof AddressInput>(key: K, value: AddressInput[K]) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    setError('');
    try {
      MarketplaceValidator.address(form); // Umpan balik cepat sebelum request.
    } catch (validationError) {
      setError(errorMessage(validationError, 'Data alamat belum lengkap.'));
      return;
    }
    setSaving(true);
    try {
      await onSubmit(form);
    } catch (saveError) {
      setError(errorMessage(saveError, 'Gagal menyimpan alamat.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.form}>
      <Text style={styles.label}>Label alamat</Text>
      <View style={styles.chips}>
        {LABELS.map((label) => (
          <Pressable
            key={label}
            accessibilityRole="radio"
            aria-checked={form.label === label}
            onPress={() => set('label', label)}
            style={[styles.chip, form.label === label && styles.chipSelected]}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={[styles.chipText, form.label === label && styles.chipTextSelected]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Input label="Nama penerima" value={form.recipient} onChangeText={(value) => set('recipient', value)} autoCapitalize="words" maxLength={100} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => phoneRef.current?.focus()} />
      <Input ref={phoneRef} label="Nomor HP" value={form.phone} onChangeText={(value) => set('phone', value)} keyboardType="phone-pad" placeholder="08xx-xxxx-xxxx" maxLength={20} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => addressRef.current?.focus()} />
      <Input
        ref={addressRef}
        label="Alamat lengkap"
        value={form.fullAddress}
        onChangeText={(value) => set('fullAddress', value)}
        placeholder="Nama jalan, nomor rumah, RT/RW, kelurahan"
        autoCapitalize="sentences"
        multiline
        maxLength={300}
      />
      <CityPicker
        label="Kabupaten/kota"
        value={form.cityCode}
        legacyText={legacyCity}
        onChange={(picked) => {
          setCity(picked);
          // Kota berganti -> pin lama (di kota lain) tidak lagi berlaku.
          setForm((current) => ({ ...current, cityCode: picked.code, city: picked.name, pin: current.cityCode === picked.code ? current.pin : null }));
        }}
      />
      <View style={styles.pinRow}>
        <MaterialCommunityIcons name={form.pin ? 'map-marker-check-outline' : 'map-marker-plus-outline'} size={22} color={form.pin ? Colors.primary : Colors.textMuted} />
        <View style={styles.pinCopy}>
          <Text style={styles.pinTitle}>{form.pin ? 'Titik lokasi sudah ditandai' : 'Titik lokasi (dianjurkan)'}</Text>
          <Text style={styles.pinHint}>
            {form.pin
              ? `${form.pin.latitude.toFixed(5)}, ${form.pin.longitude.toFixed(5)}`
              : 'Membantu kurir menemukan alamatmu. Ongkir dihitung dari kota, bukan dari titik ini.'}
          </Text>
        </View>
        <Button variant="secondary" size="md" disabled={!city} onPress={() => setPickingPin(true)}>
          {form.pin ? 'Ubah' : 'Tandai'}
        </Button>
      </View>
      {city && pickingPin ? (
        <LocationPicker
          visible={pickingPin}
          city={city}
          initial={form.pin}
          onClose={() => setPickingPin(false)}
          onConfirm={(pin, placeName) => {
            setPickingPin(false);
            // Nama jalan diisi otomatis bila alamat masih kosong; tetap bisa diedit.
            setForm((current) => ({ ...current, pin, fullAddress: current.fullAddress.trim() ? current.fullAddress : (placeName ?? '') }));
          }}
        />
      ) : null}
      {showDefaultToggle && (
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Jadikan alamat utama</Text>
          <Switch
            accessibilityLabel="Jadikan alamat utama"
            value={form.isDefault}
            onValueChange={(value) => set('isDefault', value)}
            trackColor={{ true: Colors.primary }}
          />
        </View>
      )}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Button loading={saving} onPress={() => void submit()}>
        Simpan Alamat
      </Button>
      {onCancel && (
        <Button variant="light" disabled={saving} onPress={onCancel}>
          Batal
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.md },
  label: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  chips: { flexDirection: 'row', gap: Spacing.sm },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: Spacing.lg, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  chipSelected: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  chipText: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  chipTextSelected: { color: Colors.surface },
  pinRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  pinCopy: { flex: 1, gap: 2 },
  pinTitle: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  pinHint: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 17 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  switchLabel: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
});
