import type { Position } from 'geojson';

import shapes from '@/data/districts.json';
import type { LngLat, Spot } from '@/data/types';

import { boundsOf } from './geo';

/** The nine districts with their borders (© OpenStreetMap contributors). Made by `npm run import:places`. */
export const DISTRICTS = shapes as { name: string; rings: Position[][] }[];

function inRing([lng, lat]: LngLat, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[j];
    if (y1 > lat !== y2 > lat && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}

/** The district a point is in. Islets and reefs outside every border get the closest one. */
export function regionFor(at: LngLat): string {
  const hit = DISTRICTS.find((d) => d.rings.some((r) => inRing(at, r)));
  if (hit) return hit.name;
  let best = DISTRICTS[0].name;
  let bestD = Infinity;
  for (const d of DISTRICTS) {
    for (const ring of d.rings) {
      for (const [x, y] of ring) {
        const dist = (x - at[0]) ** 2 + (y - at[1]) ** 2;
        if (dist < bestD) {
          bestD = dist;
          best = d.name;
        }
      }
    }
  }
  return best;
}

export type DistrictProgress = { name: string; spots: Spot[]; found: number; total: number; complete: boolean };

/** Approved places per district and how many are discovered. Districts without places are left out. */
export function districtProgress(spots: Spot[], discoveredIds: Set<string>): DistrictProgress[] {
  return DISTRICTS.map(({ name }) => {
    const mine = spots.filter((s) => s.region === name && (s.status ?? 'approved') === 'approved');
    const found = mine.filter((s) => discoveredIds.has(s.id)).length;
    return { name, spots: mine, found, total: mine.length, complete: mine.length > 0 && found === mine.length };
  }).filter((d) => d.total > 0);
}

/** A box around a district that stays inside the map limits. */
export function districtBounds(name: string): { sw: LngLat; ne: LngLat } {
  return boundsOf(DISTRICTS.find((d) => d.name === name)?.rings.flat() ?? []);
}
