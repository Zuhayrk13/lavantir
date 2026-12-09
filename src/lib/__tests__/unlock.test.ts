import { destination } from '@turf/destination';

import type { LngLat, Spot } from '@/data/types';
import { SEED_SPOTS } from '@/data/mock/seed/spots';
import { getUnlockState } from '@/lib/unlock';

const spot: Spot = SEED_SPOTS[0];
const at = (m: number): LngLat =>
  destination(spot.coordinate, m / 1000, 45, { units: 'kilometers' }).geometry.coordinates as LngLat;

test('discovered wins even when far away', () => {
  expect(getUnlockState(spot, at(5000), new Set([spot.id]))).toBe('discovered');
});
test('no location', () => {
  expect(getUnlockState(spot, null, new Set())).toBe('no-location');
});
test('in range at 150 m', () => {
  expect(getUnlockState(spot, at(150), new Set())).toBe('in-range');
});
test('too far at 250 m', () => {
  expect(getUnlockState(spot, at(250), new Set())).toBe('too-far');
});
