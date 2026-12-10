import { circle } from '@turf/circle';
import { distance } from '@turf/distance';
import { featureCollection, polygon } from '@turf/helpers';
import { union } from '@turf/union';
import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson';

import type { LngLat } from '@/data/types';

export const UNLOCK_RANGE_M = 200;
/** A place lights up the area around it: up to halfway to its nearest neighbour, within these limits. */
export const MAX_REVEAL_RADIUS_M = 1500;
export const MIN_REVEAL_RADIUS_M = 250;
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

/** Two places further apart than this in degrees can never limit each other. */
const FAR_DEG = 0.03;

/** How far each place's colour spreads, so unlocking one never uncovers the next. */
export function revealRadii(spots: { id: string; coordinate: LngLat }[]): Map<string, number> {
  return new Map(
    spots.map((s) => {
      let nearest = Infinity;
      for (const o of spots) {
        if (o.id === s.id) continue;
        // Skip the slow distance calculation for places that are clearly far away.
        if (Math.abs(o.coordinate[0] - s.coordinate[0]) > FAR_DEG || Math.abs(o.coordinate[1] - s.coordinate[1]) > FAR_DEG) continue;
        nearest = Math.min(nearest, distanceMeters(s.coordinate, o.coordinate));
      }
      return [s.id, Math.min(MAX_REVEAL_RADIUS_M, Math.max(MIN_REVEAL_RADIUS_M, nearest / 2))];
    }),
  );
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

export type FogHole = { center: LngLat; radiusM: number };
export type Area = Feature<Polygon | MultiPolygon>;

/**
 * Everything already uncovered: the circles around discovered places plus whole finished districts
 * (`areas`). Overlapping pieces are merged, because overlapping holes would show fog again.
 */
export function buildRevealed(holes: FogHole[], areas: Position[][] = []): Area | null {
  const pieces: Area[] = [
    ...holes
      .filter((h) => h.radiusM > 0)
      .map((h) => circle(h.center, h.radiusM, { steps: 48, units: 'meters' })),
    ...areas.map((ring) => polygon([ring])),
  ];
  if (pieces.length < 2) return pieces[0] ?? null;
  return union(featureCollection(pieces));
}

/** Adds the circle that is growing right now, without merging everything else again. */
export function withGrowing(revealed: Area | null, hole: FogHole | null): Area | null {
  if (!hole || hole.radiusM <= 0) return revealed;
  const grown = circle(hole.center, hole.radiusM, { steps: 48, units: 'meters' });
  return revealed ? union(featureCollection<Polygon | MultiPolygon>([revealed, grown])) : grown;
}

/** The box around a list of points. */
export function boundsOf(points: Position[]): { sw: LngLat; ne: LngLat } {
  if (!points.length) return MAURITIUS_BOUNDS;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return { sw: [Math.min(...xs), Math.min(...ys)], ne: [Math.max(...xs), Math.max(...ys)] };
}

/** The fog over the island, with the revealed parts cut out. */
export function buildFogPolygon(revealed: Area | null): Feature<MultiPolygon> {
  const { sw, ne } = MAURITIUS_BOUNDS;
  const p = FOG_PADDING_DEG;
  const outer: Position[] = [
    [sw[0] - p, sw[1] - p],
    [ne[0] + p, sw[1] - p],
    [ne[0] + p, ne[1] + p],
    [sw[0] - p, ne[1] + p],
    [sw[0] - p, sw[1] - p],
  ];
  const parts = !revealed
    ? []
    : revealed.geometry.type === 'Polygon'
      ? [revealed.geometry.coordinates]
      : revealed.geometry.coordinates;
  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'MultiPolygon',
      // Revealed areas can surround a patch that is still hidden: that patch gets its own fog.
      coordinates: [[outer, ...parts.map((r) => r[0])], ...parts.flatMap((r) => r.slice(1).map((ring) => [ring]))],
    },
  };
}
