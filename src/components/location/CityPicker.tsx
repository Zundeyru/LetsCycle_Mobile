import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, MAX_FONT_SCALE, Radius, Spacing } from '@/constants/theme';
import { logger } from '@/lib/logger';
import { CityService } from '@/lib/supabase/cityService';
import { errorMessage } from '@/shared/errors';
import type { CityDto } from '@/shared/types/cities';

interface CityPickerProps {
  label: string;
  /** Kode kota terpilih (tabel cities) atau null. */
  value: string | null;
  onChange(city: CityDto): void;
  /** Teks kota lama (alamat/toko sebelum Fase 2) yang ditampilkan bila belum ada kode. */
  legacyText?: string;
  error?: string;
  disabled?: boolean;
}

/** "Kota Malang" & "Kabupaten Malang" sama-sama cocok saat mengetik "malang". */
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/^(kota administrasi|kabupaten administrasi|kota|kabupaten)\s+/, '')
    .trim();

/**
 * Pilih kabupaten/kota se-Jawa (119 dari tabel `cities`) lewat lembar dengan kolom cari,
 * dikelompokkan per provinsi. Menggantikan isian kota yang diketik bebas.
 */
export function CityPicker({ label, value, onChange, legacyText, error, disabled }: CityPickerProps) {
  const [cities, setCities] = useState<CityDto[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    CityService.list()
      .then((list) => active && setCities(list))
      .catch((listError: unknown) => {
        logger.warn('Daftar kota gagal dimuat:', listError);
        if (active) setLoadError(errorMessage(listError, 'Daftar kota belum bisa dimuat.'));
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const selected = cities?.find((city) => city.code === value) ?? null;
  const sections = useMemo(() => {
    const needle = normalize(query);
    const groups = new Map<string, CityDto[]>();
    for (const city of cities ?? []) {
      if (needle && !normalize(city.name).includes(needle) && !city.province.toLowerCase().includes(needle)) continue;
      groups.set(city.province, [...(groups.get(city.province) ?? []), city]);
    }
    return [...groups.entries()].map(([title, data]) => ({ title, data }));
  }, [cities, query]);

  const display = selected?.name ?? (legacyText ? `${legacyText} (pilih ulang dari daftar)` : 'Pilih kabupaten/kota');

  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.name ?? 'belum dipilih'}`}
        accessibilityHint="Membuka daftar kabupaten/kota se-Jawa"
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.field, error ? styles.fieldError : null]}>
        <MaterialCommunityIcons name="city-variant-outline" size={20} color={Colors.textMuted} />
        <Text numberOfLines={1} style={[styles.value, !selected && styles.placeholder]}>
          {display}
        </Text>
        <MaterialCommunityIcons name="chevron-down" size={20} color={Colors.textMuted} />
      </Pressable>
      {selected ? <Text style={styles.hint}>{selected.province}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={styles.sheet}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>
              Pilih kabupaten/kota
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Tutup" hitSlop={8} onPress={() => setOpen(false)} style={styles.close}>
              <MaterialCommunityIcons name="close" size={22} color={Colors.text} />
            </Pressable>
          </View>
          <View style={styles.search}>
            <MaterialCommunityIcons name="magnify" size={20} color={Colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Cari, mis. Malang atau Jawa Timur"
              placeholderTextColor={Colors.textMuted}
              accessibilityLabel="Cari kabupaten/kota"
              autoCorrect={false}
              style={styles.searchInput}
            />
          </View>
          {loadError ? (
            <View style={styles.state}>
              <Text accessibilityRole="alert" style={styles.error}>{loadError}</Text>
              <Button
                size="md"
                onPress={() => {
                  setLoadError(null);
                  setAttempt((value) => value + 1);
                }}>
                Coba lagi
              </Button>
            </View>
          ) : !cities ? (
            <ActivityIndicator color={Colors.primary} style={styles.state} />
          ) : (
            <SectionList
              sections={sections}
              keyExtractor={(city) => city.code}
              keyboardShouldPersistTaps="handled"
              stickySectionHeadersEnabled
              renderSectionHeader={({ section }) => (
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={styles.province}>
                  {section.title}
                </Text>
              )}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="radio"
                  aria-checked={item.code === value}
                  accessibilityLabel={`${item.name}, ${item.province}`}
                  onPress={() => {
                    onChange(item);
                    setOpen(false);
                    setQuery('');
                  }}
                  style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
                  <Text style={[styles.itemText, item.code === value && styles.itemSelected]}>{item.name}</Text>
                  {item.code === value ? <MaterialCommunityIcons name="check" size={20} color={Colors.primary} /> : null}
                </Pressable>
              )}
              ListEmptyComponent={<Text style={styles.empty}>Tidak ada kota yang cocok. Daftar ini mencakup 119 kabupaten/kota di Pulau Jawa.</Text>}
            />
          )}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.sm },
  label: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.small },
  field: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  fieldError: { borderColor: Colors.danger },
  value: { flex: 1, color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.body },
  placeholder: { color: Colors.textMuted },
  hint: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  error: { color: Colors.danger, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  sheet: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.lg },
  title: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.heading },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  search: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  searchInput: { flex: 1, color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.body, paddingVertical: Spacing.sm },
  state: { padding: Spacing.xl, gap: Spacing.md, alignItems: 'center' },
  province: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.primarySoft,
    color: Colors.primaryDark,
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.caption,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  item: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  pressed: { opacity: 0.7 },
  itemText: { flex: 1, color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.body },
  itemSelected: { color: Colors.primaryDark, fontFamily: FontFamily.semiBold },
  empty: { padding: Spacing.xl, color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.small, textAlign: 'center' },
});
