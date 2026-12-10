import { destination } from '@turf/destination';

import type { LngLat } from '@/data/types';
import {
  buildFogPolygon,
  buildRevealed,
  distanceMeters,
  formatDistance,
  isInMauritius,
  isWithinUnlockRange,
  revealRadii,
} from '@/lib/geo';

const spot: LngLat = [57.4, -20.4];
const pointAt = (meters: number): LngLat =>
  destination(spot, meters / 1000, 90, { units: 'kilometers' }).geometry.coordinates as LngLat;

describe('distanceMeters', () => {
  it('is zero for the same point', () => {
    expect(distanceMeters([57.5, -20.2], [57.5, -20.2])).toBe(0);
  });
  it('measures Port Louis to Curepipe at about 17 km', () => {
    const d = distanceMeters([57.5012, -20.1609], [57.5163, -20.3162]);
    expect(d).toBeGreaterThan(17000);
    expect(d).toBeLessThan(17600);
  });
});

describe('isWithinUnlockRange', () => {
  it('accepts 150 m', () => expect(isWithinUnlockRange(pointAt(150), spot)).toBe(true));
  it('accepts exactly 200 m', () => expect(isWithinUnlockRange(pointAt(199.999), spot)).toBe(true));
  it('rejects 250 m', () => expect(isWithinUnlockRange(pointAt(250), spot)).toBe(false));
});

describe('formatDistance', () => {
  it('shows metres rounded to 10 below 1 km', () => expect(formatDistance(847)).toBe('850 m'));
  it('shows km with one decimal above 1 km', () => expect(formatDistance(4230)).toBe('4.2 km'));
});

describe('isInMauritius', () => {
  it('accepts Curepipe', () => expect(isInMauritius([57.5163, -20.3162])).toBe(true));
  it('rejects Réunion', () => expect(isInMauritius([55.53, -21.11])).toBe(false));
});

describe('fog', () => {
  const fog = (...args: Parameters<typeof buildRevealed>) => buildFogPolygon(buildRevealed(...args)).geometry.coordinates;
  it('covers everything when nothing is discovered', () => {
    expect(fog([])).toHaveLength(1);
    expect(fog([])[0]).toHaveLength(1);
    expect(fog([{ center: [57.4, -20.4], radiusM: 0 }])[0]).toHaveLength(1);
  });
  it('cuts one closed hole per separate place', () => {
    const [rings] = fog([
      { center: [57.4, -20.4], radiusM: 1500 },
      { center: [57.6, -20.1], radiusM: 1500 },
    ]);
    expect(rings).toHaveLength(3);
    for (const ring of rings.slice(1)) expect(ring[0]).toEqual(ring[ring.length - 1]);
  });
  it('merges overlapping holes, so fog never shows inside a revealed area', () => {
    const [rings] = fog([
      { center: [57.4, -20.4], radiusM: 1500 },
      { center: [57.41, -20.4], radiusM: 1500 },
    ]);
    expect(rings).toHaveLength(2);
  });
  it('uncovers a finished district as a whole', () => {
    const square = [[57.4, -20.4], [57.5, -20.4], [57.5, -20.3], [57.4, -20.3], [57.4, -20.4]];
    expect(fog([{ center: [57.45, -20.35], radiusM: 1500 }], [square])[0]).toHaveLength(2);
  });
});

test('unlocking a place never uncovers its neighbour, and lonely places reveal more', () => {
  const radii = revealRadii([
    { id: 'a', coordinate: [57.5, -20.2] },
    { id: 'b', coordinate: [57.51, -20.2] }, // about 1 km away
    { id: 'c', coordinate: [57.3, -20.4] },
  ]);
  expect(radii.get('a')! + radii.get('b')!).toBeLessThanOrEqual(distanceMeters([57.5, -20.2], [57.51, -20.2]) + 1);
  expect(radii.get('c')).toBe(1500);
});
