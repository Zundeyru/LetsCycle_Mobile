import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { CityPicker } from '@/components/location/CityPicker';
import { LocationPicker } from '@/components/location/LocationPicker';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { logger } from '@/lib/logger';
import { CityService } from '@/lib/supabase/cityService';
import { ShopLocationService } from '@/lib/supabase/shopLocationService';
import { errorMessage } from '@/shared/errors';
import type { CityDto } from '@/shared/types/cities';
import type { ShopInput } from '@/shared/types/shop';
import { ShopValidator } from '@/shared/validators/shopValidator';

interface ShopFormProps {
  /** Pemilik toko: untuk memuat lokasi toko yang sudah tersimpan (shop_locations). */
  userId: string;
  initial?: Partial<Pick<ShopInput, 'shopName' | 'shopCity' | 'shopDescription'>>;
  submitLabel: string;
  onSubmit(input: ShopInput): Promise<void>;
}

/**
 * Data toko. Fase 2: kota asal pengiriman dipilih dari daftar (menentukan zona ongkir), titik penjemputan
 * dianjurkan untuk kurir. Lokasi toko hanya terlihat oleh pemilik & admin; pembeli melihat nama kotanya saja.
 */
export function ShopForm({ userId, initial, submitLabel, onSubmit }: ShopFormProps) {
  const [form, setForm] = useState<ShopInput>({
    shopName: initial?.shopName ?? '',
    shopCity: initial?.shopCity ?? '',
    shopDescription: initial?.shopDescription ?? '',
    cityCode: null,
    pin: null,
    pickupAddress: '',
  });
  const [city, setCity] = useState<CityDto | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(true);
  const [pickingPin, setPickingPin] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Lokasi toko tersimpan -> isi form. Toko lama tanpa lokasi: kota teks lama ditampilkan untuk dipilih ulang.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const saved = await ShopLocationService.get(userId);
        if (!active || !saved) return;
        const savedCity = await CityService.byCode(saved.cityCode);
        if (!active) return;
        setCity(savedCity);
        setForm((current) => ({
          ...current,
          cityCode: saved.cityCode,
          shopCity: savedCity?.name ?? current.shopCity,
          pin: saved.pin,
          pickupAddress: saved.address ?? '',
        }));
      } catch (loadError) {
        logger.warn('Lokasi toko gagal dimuat:', loadError);
      } finally {
        if (active) setLoadingLocation(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [userId]);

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

  if (loadingLocation) return <ActivityIndicator color={Colors.primary} />;

  return (
    <View style={styles.form}>
      <Input label="Nama toko" value={form.shopName} onChangeText={(shopName) => setForm({ ...form, shopName })} autoCapitalize="words" maxLength={60} placeholder="mis. Daur Ulang Sejahtera" />
      <CityPicker
        label="Kota asal pengiriman"
        value={form.cityCode}
        legacyText={!form.cityCode && form.shopCity ? form.shopCity : undefined}
        onChange={(picked) => {
          setCity(picked);
          setForm((current) => ({ ...current, cityCode: picked.code, shopCity: picked.name, pin: current.cityCode === picked.code ? current.pin : null }));
        }}
      />
      <View style={styles.pinRow}>
        <MaterialCommunityIcons name={form.pin ? 'map-marker-check-outline' : 'map-marker-plus-outline'} size={22} color={form.pin ? Colors.primary : Colors.textMuted} />
        <View style={styles.pinCopy}>
          <Text style={styles.pinTitle}>{form.pin ? 'Titik penjemputan sudah ditandai' : 'Titik penjemputan (dianjurkan)'}</Text>
          <Text style={styles.pinHint}>Hanya kamu dan admin yang bisa melihatnya. Pembeli hanya melihat nama kota.</Text>
        </View>
        <Button variant="secondary" size="md" disabled={!city} onPress={() => setPickingPin(true)}>
          {form.pin ? 'Ubah' : 'Tandai'}
        </Button>
      </View>
      <Input
        label="Alamat penjemputan (opsional)"
        value={form.pickupAddress}
        onChangeText={(pickupAddress) => setForm({ ...form, pickupAddress })}
        autoCapitalize="sentences"
        multiline
        maxLength={300}
        placeholder="Nama jalan, nomor, patokan"
      />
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
      {city && pickingPin ? (
        <LocationPicker
          visible={pickingPin}
          city={city}
          initial={form.pin}
          onClose={() => setPickingPin(false)}
          onConfirm={(pin, placeName) => {
            setPickingPin(false);
            setForm((current) => ({ ...current, pin, pickupAddress: current.pickupAddress.trim() ? current.pickupAddress : (placeName ?? '') }));
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.md },
  pinRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  pinCopy: { flex: 1, gap: 2 },
  pinTitle: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  pinHint: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 17 },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.small },
});
