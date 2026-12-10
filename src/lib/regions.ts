import type { LngLat } from '@/data/types';

import { distanceMeters } from './geo';

// Approximate centres of the nine districts of Mauritius.
const DISTRICTS: [string, LngLat][] = [
  ['Port Louis', [57.502, -20.162]],
  ['Pamplemousses', [57.57, -20.07]],
  ['Rivière du Rempart', [57.67, -20.06]],
  ['Flacq', [57.71, -20.22]],
  ['Grand Port', [57.66, -20.39]],
  ['Savanne', [57.5, -20.47]],
  ['Plaines Wilhems', [57.49, -20.3]],
  ['Moka', [57.58, -20.23]],
  ['Black River', [57.37, -20.37]],
];

/** The district a point is closest to (good enough to label a spot; admins can correct it). */
export function regionFor(at: LngLat): string {
  let best = DISTRICTS[0];
  for (const d of DISTRICTS) if (distanceMeters(at, d[1]) < distanceMeters(at, best[1])) best = d;
  return best[0];
}
