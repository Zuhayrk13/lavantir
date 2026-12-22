import { tipsFor } from '@/features/spot/BeforeYouGo';

const noon = new Date('2026-12-22T08:00:00Z');
const icons = (category: 'beach' | 'hike' | 'waterfall', difficulty: 'easy' | 'hard', coordinate: [number, number]) =>
  tipsFor({ category, difficulty, coordinate }, noon).map((t) => t.icon);

test('an easy beach needs no warnings, a mountain and an islet do', () => {
  expect(icons('beach', 'easy', [57.5555, -20.0039])).toEqual([]);
  expect(icons('hike', 'hard', [57.325, -20.4542])).toEqual(expect.arrayContaining(['moon-outline', 'people-outline', 'rainy-outline']));
  expect(icons('beach', 'easy', [57.8038, -20.272])).toContain('boat-outline');
});

test('gives the real sunset, and tomorrow’s in the evening', () => {
  const text = (at: string) => tipsFor({ category: 'hike', difficulty: 'hard', coordinate: [57.325, -20.4542] }, new Date(at))[0].text;
  expect(text('2026-12-22T08:00:00Z')).toMatch(/18:5\d today/);
  expect(text('2026-12-22T16:00:00Z')).toMatch(/tomorrow/);
});
