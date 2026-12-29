/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.1 STATE
 *     2.2 FUNCTION
 *     2.4 MAIN RENDER
 * 1.3 STYLESHEET SECTION
 */

// 1.1 IMPORT SECTION
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';

import { TpsMapFallback } from '@/components/location/TpsMapFallback';
import type { TpsMapProps } from '@/components/location/tpsMapProps';
import { NATIVE_MAPS_AVAILABLE } from '@/lib/location/mapsAvailability';
import { Colors, Radius } from '@/constants/theme';

/** Area awal peta (Kota Malang, lokasi semua TPS di database) sebelum posisi user diketahui. */
const INITIAL_REGION = { latitude: -7.96, longitude: 112.62, latitudeDelta: 0.08, longitudeDelta: 0.08 };
const USER_DELTA = 0.03;

// 1.2 EXPORT FUNCTION
/** APK Android tanpa kunci Google Maps -> pengganti (bukan peta abu-abu kosong). */
export function TpsMap(props: TpsMapProps) {
  return NATIVE_MAPS_AVAILABLE ? <NativeTpsMap {...props} /> : <TpsMapFallback {...props} />;
}

/** Peta Android/iOS. Versi web ada di TpsMap.tsx. */
function NativeTpsMap({ ref, points, userCoordinate, nearestId, selectedId, onSelect, style }: TpsMapProps) {
  // 2.1 STATE
  const mapRef = useRef<MapView>(null);
  const [isMapReady, setIsMapReady] = useState(false);
  /** Kamera hanya dipusatkan otomatis sekali; setelah itu user bebas menggeser peta. */
  const hasCentered = useRef(false);

  // 2.2 FUNCTION
  useImperativeHandle(
    ref,
    () => ({
      focusOn({ latitude, longitude }) {
        mapRef.current?.animateToRegion({ latitude, longitude, latitudeDelta: 0.012, longitudeDelta: 0.012 }, 500);
      },
    }),
    [],
  );

  // Posisi pertama didapat -> kamera berpusat pada user.
  useEffect(() => {
    if (!isMapReady || !userCoordinate || hasCentered.current) return;
    hasCentered.current = true;
    mapRef.current?.animateToRegion({ ...userCoordinate, latitudeDelta: USER_DELTA, longitudeDelta: USER_DELTA }, 600);
  }, [isMapReady, userCoordinate]);

  // 2.4 MAIN RENDER
  return (
    <View style={[styles.container, style]}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={INITIAL_REGION}
        toolbarEnabled={false}
        onMapReady={() => setIsMapReady(true)}>
        {points.map((point) => {
          const color = point.id === nearestId ? Colors.lime : Colors.primary;
          const coordinate = { latitude: point.latitude, longitude: point.longitude };
          return [
            // Lingkaran radius geofence; ditebalkan untuk TPS yang dipilih.
            <Circle
              key={`area-${point.id}-${point.id === selectedId}`}
              center={coordinate}
              radius={point.geofenceRadiusM}
              strokeWidth={point.id === selectedId ? 2 : 1}
              strokeColor={Colors.primary}
              fillColor="rgba(58, 125, 68, 0.12)"
            />,
            <Marker
              // Warna ikut di key agar marker dipasang ulang saat TPS terdekat berganti.
              key={`${point.id}-${color}`}
              coordinate={coordinate}
              title={point.name}
              description={point.address}
              pinColor={color}
              onPress={() => onSelect(point.id)}
            />,
          ];
        })}
        {userCoordinate && <Marker coordinate={userCoordinate} title="Posisi kamu" pinColor={Colors.forest} />}
      </MapView>
    </View>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  container: { borderRadius: Radius.lg, overflow: 'hidden', backgroundColor: Colors.primaryLight },
  map: { flex: 1 },
});
