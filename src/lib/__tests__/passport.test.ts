import { SEED_SPOTS } from '@/data/mock/seed/spots';
import { passportPages, passportStats } from '@/lib/passport';

const dates = new Map([
  ['gris-gris', '2026-11-30T21:30:00Z'], // already 1 December in Mauritius
  ['le-pouce', '2026-12-04T05:00:00Z'],
  ['trou-aux-cerfs', '2026-10-02T05:00:00Z'],
  ['removed-place', '2026-10-03T05:00:00Z'],
]);

test('one page per month in Mauritius time, newest first', () => {
  const pages = passportPages(SEED_SPOTS, dates);
  expect(pages.map((p) => p.title)).toEqual(['December 2026', 'October 2026']);
  expect(pages[0].stamps.map((s) => s.spot.id)).toEqual(['le-pouce', 'gris-gris']);
  // A place that is no longer on the map leaves no hole.
  expect(pages[1].stamps.map((s) => s.spot.id)).toEqual(['trou-aux-cerfs']);
});

test('sums up the journey', () => {
  expect(passportStats(SEED_SPOTS, dates)).toEqual({ places: 3, districts: 3, days: 3, since: '2026-10-02T05:00:00Z' });
  expect(passportStats(SEED_SPOTS, new Map())).toEqual({ places: 0, districts: 0, days: 0, since: null });
});
