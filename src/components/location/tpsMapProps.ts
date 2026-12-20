/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT TYPES
 */

// 1.1 IMPORT SECTION
import type { Ref } from 'react';
import type { ViewStyle } from 'react-native';

import type { Coordinate } from '@/lib/location/distance';
import type { TpsDto } from '@/shared/types/tps';

// 1.2 EXPORT TYPES
export interface TpsMapHandle {
  /** Geser dan perbesar peta ke satu titik. */
  focusOn(coordinate: Coordinate): void;
}

export interface TpsMapProps {
  ref?: Ref<TpsMapHandle>;
  points: TpsDto[];
  userCoordinate: Coordinate | null;
  nearestId: number | null;
  selectedId: number | null;
  onSelect(id: number): void;
  style?: ViewStyle;
}
