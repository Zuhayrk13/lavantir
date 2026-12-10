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
