import { islandProgress } from '@/lib/progress';

test('island progress as a whole percentage', () => {
  expect(islandProgress(3, 15)).toBe(20);
  expect(islandProgress(0, 0)).toBe(0);
  expect(islandProgress(15, 15)).toBe(100);
  expect(islandProgress(1, 3)).toBe(33);
});
