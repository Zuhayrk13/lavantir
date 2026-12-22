import { SEED_SPOTS } from '@/data/mock/seed/spots';
import { buildFogPolygon, buildRevealed } from '@/lib/geo';
import { clearedPercent, DISTRICTS, districtBounds, districtProgress, regionFor, isOffshore } from '@/lib/regions';

test('places are in the right district, using the real borders', () => {
  expect(DISTRICTS).toHaveLength(9);
  for (const s of SEED_SPOTS) expect([s.id, regionFor(s.coordinate)]).toEqual([s.id, s.region]);
});

test('progress counts only approved places, and 100% means all of them', () => {
  const moka = SEED_SPOTS.filter((s) => s.region === 'Moka');
  const pending = { ...moka[0], id: 'mine', status: 'pending' as const };
  const before = districtProgress([...SEED_SPOTS, pending], new Set([moka[0].id])).find((d) => d.name === 'Moka');
  expect(before).toMatchObject({ found: 1, total: moka.length, complete: moka.length === 1 });
  const after = districtProgress([...SEED_SPOTS, pending], new Set(moka.map((s) => s.id))).find((d) => d.name === 'Moka');
  expect(after?.complete).toBe(true);
});

test('every real district can be uncovered on the map', () => {
  const area = buildRevealed([], DISTRICTS.flatMap((d) => d.rings));
  expect(buildFogPolygon(area).geometry.coordinates[0].length).toBeGreaterThan(1);
});

test('district bounds surround the district', () => {
  const { sw, ne } = districtBounds('Savanne');
  const [lng, lat] = SEED_SPOTS.find((s) => s.id === 'gris-gris')!.coordinate;
  expect(lng > sw[0] && lng < ne[0] && lat > sw[1] && lat < ne[1]).toBe(true);
});

test('the cleared share counts land only, once, and reaches 100 for a finished island', () => {
  expect(clearedPercent(null)).toBe(0);
  // A 1.5 km circle inland is about 7.07 km² of the roughly 1,865 km² island.
  const inland = { center: [57.55, -20.3] as [number, number], radiusM: 1500 };
  const one = clearedPercent(buildRevealed([inland]));
  expect(one).toBeGreaterThan(0.35);
  expect(one).toBeLessThan(0.41);
  expect(clearedPercent(buildRevealed([inland, inland]))).toBeCloseTo(one, 3);
  expect(clearedPercent(buildRevealed([{ center: [57.3, -20.0], radiusM: 1500 }]))).toBe(0);
  expect(clearedPercent(buildRevealed([], DISTRICTS.flatMap((d) => d.rings)))).toBe(100);
});

test('knows which places need a boat', () => {
  // Île aux Cerfs, Île aux Bénitiers, Flat Island, Île aux Aigrettes
  for (const at of [[57.8038, -20.272], [57.3455, -20.4135], [57.657167, -19.876163], [57.7312, -20.4204]] as [number, number][]) expect(isOffshore(at)).toBe(true);
  // Le Morne, Gris Gris cliffs, Trou aux Cerfs, Pointe aux Canonniers, Blue Bay beach
  for (const at of [[57.325, -20.4542], [57.5322, -20.5245], [57.5115, -20.3179], [57.5555, -20.0039], [57.7095, -20.4437]] as [number, number][]) expect(isOffshore(at)).toBe(false);
});
