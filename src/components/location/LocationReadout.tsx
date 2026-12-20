import { StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';

interface LocationReadoutProps {
  coords: { latitude: number; longitude: number };
  accuracyM: number | null;
  placeName: string | null;
}

/** "Lokasi kamu: Jl. …" + lat, lng, dan akurasi GPS (meter). */
export function LocationReadout({ coords, accuracyM, placeName }: LocationReadoutProps) {
  return (
    <View style={styles.values}>
      <Text style={styles.place}>Lokasi kamu: {placeName ?? 'alamat tidak tersedia'}</Text>
      <Text style={styles.coordinates} selectable>
        Lat {coords.latitude.toFixed(6)} · Lng {coords.longitude.toFixed(6)}
      </Text>
      <Text style={styles.coordinates}>
        Akurasi {accuracyM !== null ? `±${Math.round(accuracyM)} m` : 'tidak diketahui'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  values: { gap: Spacing.xs },
  place: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.body, lineHeight: 20 },
  coordinates: { color: Colors.secondaryText, fontFamily: FontFamily.body, fontSize: FontSize.caption },
});
