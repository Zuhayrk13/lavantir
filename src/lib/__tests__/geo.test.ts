import { destination } from '@turf/destination';

import type { LngLat } from '@/data/types';
import {
  buildFogPolygon,
  distanceMeters,
  formatDistance,
  isInMauritius,
  isWithinUnlockRange,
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

describe('buildFogPolygon', () => {
  it('is a single outer ring with no holes', () => {
    expect(buildFogPolygon([]).geometry.coordinates).toHaveLength(1);
  });
  it('adds one closed ring per hole', () => {
    const rings = buildFogPolygon([
      { center: [57.4, -20.4], radiusM: 1500 },
      { center: [57.6, -20.1], radiusM: 1500 },
    ]).geometry.coordinates;
    expect(rings).toHaveLength(3);
    for (const ring of rings.slice(1)) expect(ring[0]).toEqual(ring[ring.length - 1]);
  });
  it('skips holes with zero radius', () => {
    expect(buildFogPolygon([{ center: [57.4, -20.4], radiusM: 0 }]).geometry.coordinates).toHaveLength(1);
  });
});
