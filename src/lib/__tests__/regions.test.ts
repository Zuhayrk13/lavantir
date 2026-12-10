import { SEED_SPOTS } from '@/data/mock/seed/spots';
import { buildFogPolygon, buildRevealed } from '@/lib/geo';
import { DISTRICTS, districtBounds, districtProgress, regionFor } from '@/lib/regions';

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
