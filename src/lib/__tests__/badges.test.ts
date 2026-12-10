import { SEED_SPOTS } from '@/data/mock/seed/spots';
import { computeBadges, explorerLevel } from '@/lib/badges';
import { buildWorldMask } from '@/lib/geo';

const ids = (cat?: string) => new Set(SEED_SPOTS.filter((s) => !cat || s.category === cat).map((s) => s.id));

test('nothing is earned for a new user', () => {
  const badges = computeBadges({ spots: SEED_SPOTS, discoveredIds: new Set(), posts: 0, saved: 0 });
  expect(badges.every((b) => !b.earned)).toBe(true);
  expect(badges.every((b) => b.current === 0)).toBe(true);
});

test('discovering every waterfall earns the waterfall badge', () => {
  const badges = computeBadges({ spots: SEED_SPOTS, discoveredIds: ids('waterfall'), posts: 0, saved: 0 });
  expect(badges.find((b) => b.id === 'waterfalls')?.earned).toBe(true);
  expect(badges.find((b) => b.id === 'first')?.earned).toBe(true);
  expect(badges.find((b) => b.id === 'beaches')?.earned).toBe(false);
});

test('everything is earned when all spots are discovered and you post and save', () => {
  const badges = computeBadges({ spots: SEED_SPOTS, discoveredIds: ids(), posts: 3, saved: 9 });
  expect(badges.every((b) => b.earned)).toBe(true);
  // progress never goes past the target
  expect(badges.every((b) => b.current <= b.target)).toBe(true);
});

test('world mask fades in from the island outwards', () => {
  const mask = buildWorldMask();
  const opacities = mask.features.map((f) => f.properties.o);
  expect(opacities[0]).toBe(1); // the solid outer cover
  const ring = opacities.slice(1);
  expect(ring.length).toBeGreaterThan(3);
  expect([...ring].sort((a, b) => a - b)).toEqual(ring); // increasing outward
  expect(Math.max(...ring)).toBeLessThan(1);
});

test('explorer level grows with discoveries', () => {
  expect(explorerLevel(0)).toMatchObject({ level: 1, next: 1 });
  expect(explorerLevel(1).level).toBe(2);
  expect(explorerLevel(7).title).toBe('Trailblazer');
  expect(explorerLevel(15)).toMatchObject({ level: 5, next: 25 });
  expect(explorerLevel(100)).toMatchObject({ level: 8, next: null });
});
