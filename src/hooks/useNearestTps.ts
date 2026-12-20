/*
 * TABLE OF CONTENTS
 * 1.1 IMPORT SECTION
 * 1.2 EXPORT FUNCTION
 *     2.1 STATE
 *     2.3 RETURN
 */

// 1.1 IMPORT SECTION
import { useMemo } from 'react';

import { haversineKm } from '@/lib/location/distance';
import type { Coordinate } from '@/lib/location/distance';
import type { TpsDto } from '@/shared/types/tps';

export interface RankedTps extends TpsDto {
  /** Null selama posisi user belum diketahui. */
  distanceKm: number | null;
}

// 1.2 EXPORT FUNCTION
/** Hitung jarak Haversine ke tiap TPS lalu urutkan dari yang terdekat. */
export function useNearestTps(coordinate: Coordinate | null, points: TpsDto[]) {
  // 2.1 STATE
  const rankedPoints = useMemo<RankedTps[]>(
    () =>
      points
        .map((point) => ({ ...point, distanceKm: coordinate ? haversineKm(coordinate, point) : null }))
        .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0)),
    [coordinate, points],
  );

  // 2.3 RETURN
  return { rankedPoints, nearest: coordinate ? (rankedPoints[0] ?? null) : null };
}
