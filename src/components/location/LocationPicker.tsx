import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/common/Button';
import { PinMap } from '@/components/location/PinMap';
import type { PinMapHandle } from '@/components/location/pinMapProps';
import { Colors, FontFamily, FontSize, Radius, Shadow, Spacing } from '@/constants/theme';
import { haversineKm } from '@/lib/location/distance';
import { logger } from '@/lib/logger';
import { locationService } from '@/services/LocationService';
import type { CityDto, PinDto } from '@/shared/types/cities';

/** Sama dengan batas database (check_pin_near_city): pin harus <= 80 km dari pusat kota yang dipilih. */
const MAX_DISTANCE_KM = 80;

interface LocationPickerProps {
  visible: boolean;
  city: CityDto;
  initial: PinDto | null;
  onClose(): void;
  /** `placeName`: nama jalan hasil reverse geocoding (boleh null), untuk mengisi alamat bila masih kosong. */
  onConfirm(pin: PinDto, placeName: string | null): void;
}

/**
 * Pilih titik lokasi (Fase 2): peta layar penuh, pin di tengah, geser peta untuk mengatur.
 * Peta mulai dari pin tersimpan atau pusat kota yang dipilih. Pin dianjurkan (untuk penjemputan/pengantaran
 * kurir), tidak memengaruhi ongkir.
 */
export function LocationPicker({ visible, city, initial, onClose, onConfirm }: LocationPickerProps) {
  const start = initial ?? { latitude: city.latitude, longitude: city.longitude };
  const [center, setCenter] = useState<PinDto>(start);
  const [placeName, setPlaceName] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState('');
  const mapRef = useRef<PinMapHandle>(null);

  const distanceKm = haversineKm({ latitude: city.latitude, longitude: city.longitude }, center);
  const tooFar = distanceKm > MAX_DISTANCE_KM;

  // Nama jalan untuk titik tengah (ditunda sebentar agar tidak memanggil geocoder setiap geser).
  useEffect(() => {
    if (!visible) return;
    let active = true;
    const timer = setTimeout(() => {
      locationService
        .getPlaceName(center)
        .then((name) => active && setPlaceName(name))
        .catch(() => active && setPlaceName(null));
    }, 600);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [center, visible]);

  const locateMe = async () => {
    setLocating(true);
    setMessage('');
    try {
      const permission = await locationService.requestPermission();
      if (permission.status !== 'granted') {
        setMessage('Izin lokasi ditolak. Geser peta secara manual, atau izinkan lokasi di Pengaturan.');
        return;
      }
      const position = await locationService.getPrecisePosition();
      const pin = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      setCenter(pin);
      mapRef.current?.focusOn(pin);
    } catch (locateError) {
      logger.warn('Lokasi saat ini tidak didapat:', locateError);
      setMessage('Lokasimu belum bisa didapat. Pastikan GPS aktif, atau geser peta secara manual.');
    } finally {
      setLocating(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Tutup peta" hitSlop={8} onPress={onClose} style={styles.close}>
            <MaterialCommunityIcons name="close" size={22} color={Colors.text} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text accessibilityRole="header" style={styles.title}>Tandai titik lokasi</Text>
            <Text style={styles.subtitle}>{city.name}</Text>
          </View>
        </View>

        <PinMap ref={mapRef} initial={start} onCenterChange={setCenter} style={styles.map} />

        <View style={styles.panel}>
          <Button variant="secondary" size="md" loading={locating} onPress={() => void locateMe()}>
            Pakai lokasi saya
          </Button>
          <View style={styles.place}>
            <MaterialCommunityIcons name="map-marker-outline" size={20} color={Colors.primaryDark} />
            <View style={styles.placeCopy}>
              <Text numberOfLines={2} style={styles.placeName}>
                {placeName ?? 'Nama jalan belum diketahui'}
              </Text>
              <Text style={styles.coords}>
                {center.latitude.toFixed(5)}, {center.longitude.toFixed(5)}
              </Text>
            </View>
          </View>
          {tooFar ? (
            <Text accessibilityRole="alert" style={styles.warning}>
              Titik ini {Math.round(distanceKm)} km dari pusat {city.name}. Geser pin ke dalam wilayah kota yang dipilih (maks. {MAX_DISTANCE_KM} km).
            </Text>
          ) : null}
          {message ? <Text style={styles.warning}>{message}</Text> : null}
          <Button disabled={tooFar} onPress={() => onConfirm(center, placeName)}>
            Pakai titik ini
          </Button>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1 },
  title: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.title },
  subtitle: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.small },
  map: { flex: 1 },
  panel: {
    gap: Spacing.md,
    padding: Spacing.lg,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    backgroundColor: Colors.surface,
    ...Shadow.md,
  },
  place: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  placeCopy: { flex: 1, gap: 2 },
  placeName: { color: Colors.text, fontFamily: FontFamily.medium, fontSize: FontSize.body },
  coords: { color: Colors.textMuted, fontFamily: FontFamily.body, fontSize: FontSize.caption },
  warning: { color: Colors.closed, fontFamily: FontFamily.medium, fontSize: FontSize.small, lineHeight: 19 },
});
