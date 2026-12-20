import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import { errorMessage } from '@/shared/errors';
import type { ShopInput } from '@/shared/types/shop';
import { ShopValidator } from '@/shared/validators/shopValidator';

interface ShopFormProps {
  initial?: Partial<ShopInput>;
  submitLabel: string;
  onSubmit(input: ShopInput): Promise<void>;
}

export function ShopForm({ initial, submitLabel, onSubmit }: ShopFormProps) {
  const [form, setForm] = useState<ShopInput>({
    shopName: initial?.shopName ?? '',
    shopCity: initial?.shopCity ?? '',
    shopDescription: initial?.shopDescription ?? '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setError('');
    try {
      ShopValidator.shop(form);
    } catch (validationError) {
      setError(errorMessage(validationError, 'Data toko belum lengkap.'));
      return;
    }
    setSaving(true);
    try {
      await onSubmit(form);
    } catch (saveError) {
      setError(errorMessage(saveError, 'Gagal menyimpan toko.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.form}>
      <Input label="Nama toko" value={form.shopName} onChangeText={(shopName) => setForm({ ...form, shopName })} autoCapitalize="words" maxLength={60} placeholder="mis. Daur Ulang Sejahtera" />
      <Input label="Kota" value={form.shopCity} onChangeText={(shopCity) => setForm({ ...form, shopCity })} autoCapitalize="words" maxLength={60} placeholder="mis. Malang" />
      <Input
        label="Deskripsi toko (opsional)"
        value={form.shopDescription}
        onChangeText={(shopDescription) => setForm({ ...form, shopDescription })}
        autoCapitalize="sentences"
        multiline
        maxLength={500}
        placeholder="Ceritakan produk daur ulang yang kamu jual"
      />
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Button loading={saving} onPress={() => void submit()}>
        {submitLabel}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.md },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
});
