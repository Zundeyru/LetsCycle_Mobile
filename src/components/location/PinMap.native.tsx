import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView from 'react-native-maps';

import { PinMapFallback } from '@/components/location/PinMapFallback';
import type { PinMapProps } from '@/components/location/pinMapProps';
import { NATIVE_MAPS_AVAILABLE } from '@/lib/location/mapsAvailability';
import { Colors } from '@/constants/theme';

const DELTA = 0.01;

/** APK Android tanpa kunci Google Maps -> pengganti (bukan peta abu-abu kosong). */
export function PinMap(props: PinMapProps) {
  return NATIVE_MAPS_AVAILABLE ? <NativePinMap {...props} /> : <PinMapFallback {...props} />;
}

/** Peta Android/iOS dengan pin TETAP di tengah: geser peta untuk mengatur titik. Versi web: PinMap.tsx. */
function NativePinMap({ ref, initial, onCenterChange, style }: PinMapProps) {
  const mapRef = useRef<MapView>(null);

  useImperativeHandle(
    ref,
    () => ({
      focusOn({ latitude, longitude }) {
        mapRef.current?.animateToRegion({ latitude, longitude, latitudeDelta: DELTA, longitudeDelta: DELTA }, 500);
      },
    }),
    [],
  );

  return (
    <View style={[styles.container, style]}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...initial, latitudeDelta: DELTA * 3, longitudeDelta: DELTA * 3 }}
        showsUserLocation
        toolbarEnabled={false}
        onRegionChangeComplete={(region) => onCenterChange({ latitude: region.latitude, longitude: region.longitude })}
      />
      {/* Pin di tengah peta (tidak ikut bergeser); ujung bawahnya tepat di titik tengah. */}
      <View pointerEvents="none" style={styles.pinWrap}>
        <MaterialCommunityIcons name="map-marker" size={44} color={Colors.primary} style={styles.pin} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  pinWrap: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  pin: { marginTop: -44 },
});
