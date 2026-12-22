import type { Spot } from '@/data/types';
import { groupPins, zoomToSplit } from '@/features/map/cluster';

const at = (id: string, lng: number, lat: number) => ({ id, coordinate: [lng, lat] }) as Spot;
// Two Port Louis museums ~150 m apart, and a far-away beach.
const spots = [at('a', 57.5017, -20.1599), at('b', 57.503, -20.1606), at('far', 57.32, -20.45)];

test('close pins are grouped when zoomed out and separate when zoomed in', () => {
  const out = groupPins(spots, 9.5);
  expect(out).toHaveLength(2);
  expect(out[0].spots.map((s) => s.id)).toEqual(['a', 'b']);
  expect(groupPins(spots, 16)).toHaveLength(3);
});

test('no place is ever lost or shown twice', () => {
  for (const zoom of [8.5, 10, 12, 14, 16]) {
    expect(groupPins(spots, zoom).flatMap((g) => g.spots.map((s) => s.id)).sort()).toEqual(['a', 'b', 'far']);
  }
});

test('the selected place always has its own pin', () => {
  for (const keep of ['a', 'b']) {
    const own = groupPins(spots, 9.5, keep).find((g) => g.id === keep);
    expect(own?.spots).toHaveLength(1);
  }
});

test('tapping a group zooms in far enough to split it', () => {
  const group = groupPins(spots, 9.5)[0];
  const zoom = zoomToSplit(group, 9.5);
  expect(groupPins(group.spots, zoom).length).toBeGreaterThan(1);
});

test('no two pins are drawn on top of each other, also on the tilted map', () => {
  // A dense patch: places every ~600 m.
  const many = Array.from({ length: 150 }, (_, i) => at(`p${i}`, 57.4 + (i % 15) * 0.0057, -20.2 - Math.floor(i / 15) * 0.0057));
  for (const zoom of [8.5, 10, 11.5, 13]) {
    const scale = (512 * 2 ** zoom) / 360;
    const pins = groupPins(many, zoom).map((g) => [g.center[0] * scale, (g.center[1] * scale) / Math.cos((20.2 * Math.PI) / 180)]);
    pins.forEach(([x, y], i) => pins.slice(i + 1).forEach(([u, v]) => expect(Math.hypot(x - u, (y - v) * 0.7)).toBeGreaterThan(54)));
  }
});
