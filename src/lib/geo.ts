import circle from '@turf/circle';
import distance from '@turf/distance';
import { polygon } from '@turf/helpers';
import type { Feature, Polygon, Position } from 'geojson';

import type { LngLat } from '@/data/types';

export const UNLOCK_RANGE_M = 200;
export const REVEAL_RADIUS_M = 1500;
export const MAURITIUS_BOUNDS: { sw: LngLat; ne: LngLat } = {
  sw: [57.25, -20.55],
  ne: [57.85, -19.95],
};

const FOG_PADDING_DEG = 0.5;

export function distanceMeters(a: LngLat, b: LngLat): number {
  return distance(a, b, { units: 'meters' });
}

export function isWithinUnlockRange(user: LngLat, spot: LngLat): boolean {
  return distanceMeters(user, spot) <= UNLOCK_RANGE_M;
}

export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

export function isInMauritius([lng, lat]: LngLat): boolean {
  const { sw, ne } = MAURITIUS_BOUNDS;
  return lng >= sw[0] && lng <= ne[0] && lat >= sw[1] && lat <= ne[1];
}

export function buildFogPolygon(holes: { center: LngLat; radiusM: number }[]): Feature<Polygon> {
  const { sw, ne } = MAURITIUS_BOUNDS;
  const p = FOG_PADDING_DEG;
  const outer: Position[] = [
    [sw[0] - p, sw[1] - p],
    [ne[0] + p, sw[1] - p],
    [ne[0] + p, ne[1] + p],
    [sw[0] - p, ne[1] + p],
    [sw[0] - p, sw[1] - p],
  ];
  const inner = holes
    .filter((h) => h.radiusM > 0)
    .map((h) => circle(h.center, h.radiusM, { steps: 64, units: 'meters' }).geometry.coordinates[0]);
  return polygon([outer, ...inner]);
}
