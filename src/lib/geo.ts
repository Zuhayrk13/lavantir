import { circle } from '@turf/circle';
import { distance } from '@turf/distance';
import { featureCollection, polygon } from '@turf/helpers';
import type { Feature, FeatureCollection, Polygon, Position } from 'geojson';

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

/** A world-sized polygon with one hole around Mauritius: everything outside the island area is hidden. */
function box(pad: number, clockwise = false): Position[] {
  const { sw, ne } = MAURITIUS_BOUNDS;
  const ring: Position[] = [
    [sw[0] - pad, sw[1] - pad],
    [ne[0] + pad, sw[1] - pad],
    [ne[0] + pad, ne[1] + pad],
    [sw[0] - pad, ne[1] + pad],
    [sw[0] - pad, sw[1] - pad],
  ];
  return clockwise ? ring.reverse() : ring;
}

/** Inner edge of the world mask (degrees around the island) and how far its fade reaches. */
export const MASK_FADE_START_DEG = 0.25;
export const MASK_FADE_END_DEG = 0.85;
const MASK_STEPS = 8;

/**
 * Covers everything outside Mauritius. The edge fades out in steps so there is no hard line in
 * the sea. Each feature has an `o` property with its opacity.
 */
export function buildWorldMask(): FeatureCollection<Polygon, { o: number }> {
  const world: Position[] = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ];
  const features: Feature<Polygon, { o: number }>[] = [
    polygon([world, box(MASK_FADE_END_DEG, true)], { o: 1 }),
  ];
  const step = (MASK_FADE_END_DEG - MASK_FADE_START_DEG) / MASK_STEPS;
  for (let i = 0; i < MASK_STEPS; i++) {
    const inner = MASK_FADE_START_DEG + i * step;
    features.push(polygon([box(inner + step), box(inner, true)], { o: (i + 1) / (MASK_STEPS + 1) }));
  }
  return featureCollection(features);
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
