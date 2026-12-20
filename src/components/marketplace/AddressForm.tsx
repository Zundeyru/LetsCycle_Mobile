import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Input, type TextInputRef } from '@/components/common/Input';
import { Colors, FontFamily, FontSize, Radius, Spacing, MAX_FONT_SCALE } from '@/constants/theme';
import { errorMessage } from '@/shared/errors';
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
    isDefault: initial?.isDefault ?? false,
  });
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
      <Input label="Kota" value={form.city} onChangeText={(value) => set('city', value)} autoCapitalize="words" maxLength={60} />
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
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  switchLabel: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
});
