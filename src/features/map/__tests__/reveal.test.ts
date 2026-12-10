import { REVEAL_DURATION_MS, revealRadiusAt } from '@/features/map/reveal';

test('starts at zero and ends at the full radius', () => {
  expect(REVEAL_DURATION_MS).toBe(1200);
  expect(revealRadiusAt(0, 1500)).toBe(0);
  expect(revealRadiusAt(1200, 1500)).toBe(1500);
  expect(revealRadiusAt(5000, 1500)).toBe(1500);
});

test('eases out: already past half way at half time', () => {
  expect(revealRadiusAt(600, 1500)).toBeGreaterThan(750);
});

test('only grows', () => {
  for (let t = 100; t <= 1200; t += 100) expect(revealRadiusAt(t, 1500)).toBeGreaterThan(revealRadiusAt(t - 100, 1500));
});
