import type { Spot } from '@/data/types';
import { dayPlan, driveMinutes, mapsUrl, planSeed, type PlanOptions } from '@/lib/dayPlan';

const spot = (id: string, lng: number, lat: number, extra: Partial<Spot> = {}): Spot => ({
  id, name: id, region: 'Moka', category: 'beach', description: '', coordinate: [lng, lat], difficulty: 'easy',
  gradient: ['#000', '#fff'], entryFee: 'free', ...extra,
});
const start: [number, number] = [57.5, -20.2];
const near = Array.from({ length: 8 }, (_, i) => spot(`near-${i}`, 57.52 + i * 0.012, -20.21 - i * 0.008, { category: i % 2 ? 'beach' : 'heritage' }));
const options: PlanOptions = { start, hours: 4, maxDifficulty: 'moderate', freeOnly: false, categories: new Set(), seed: 1 };

test('the plan fits the time, including the drive back', () => {
  for (const hours of [2, 4, 8]) {
    const plan = dayPlan(near, new Set(), new Set(), { ...options, hours });
    expect(plan.stops.length).toBeGreaterThan(0);
    expect(plan.totalMinutes).toBeLessThanOrEqual(hours * 60);
    const sum = plan.stops.reduce((m, s) => m + s.driveMinutes + s.visitMinutes, plan.backMinutes);
    expect(sum).toBe(plan.totalMinutes);
  }
});

test('more time means more places, but never a rushed list', () => {
  const count = (hours: number) => dayPlan(near, new Set(), new Set(), { ...options, hours }).stops.length;
  expect(count(8)).toBeGreaterThan(count(2));
  expect(count(8)).toBeLessThanOrEqual(6);
});

test('only new places that match what you asked for', () => {
  const spots = [
    ...near,
    spot('paid', 57.51, -20.21, { entryFee: 'paid' }),
    spot('hard', 57.505, -20.205, { difficulty: 'hard', category: 'hike' }),
    spot('pending', 57.502, -20.202, { status: 'pending' }),
  ];
  const plan = dayPlan(spots, new Set(['near-0', 'near-1']), new Set(), { ...options, hours: 8, freeOnly: true });
  const ids = plan.stops.map((s) => s.spot.id);
  for (const no of ['near-0', 'near-1', 'paid', 'hard', 'pending']) expect(ids).not.toContain(no);
  const beaches = dayPlan(spots, new Set(), new Set(), { ...options, categories: new Set(['beach']) });
  expect(beaches.stops.every((s) => s.spot.category === 'beach')).toBe(true);
});

test('never sends you driving to an islet', () => {
  const cerfs = spot('ile-aux-cerfs', 57.8038, -20.272);
  expect(dayPlan([cerfs], new Set(), new Set(), { ...options, start: [57.77, -20.25], hours: 8 }).stops).toEqual([]);
});

test('places you saved come first when they fit', () => {
  const plan = dayPlan(near, new Set(), new Set(['near-6']), { ...options, hours: 3 });
  expect(plan.stops.map((s) => s.spot.id)).toContain('near-6');
});

test('the order is a sensible loop, not a zigzag', () => {
  const plan = dayPlan(near, new Set(), new Set(), { ...options, hours: 8 });
  const drive = (ids: Spot[]) => ids.reduce((m, s, i) => m + driveMinutes(i ? ids[i - 1].coordinate : start, s.coordinate), driveMinutes(ids[ids.length - 1].coordinate, start));
  const order = plan.stops.map((s) => s.spot);
  const best = drive(order);
  for (let i = 0; i < order.length; i++)
    for (let j = i + 1; j < order.length; j++) {
      const swapped = [...order];
      [swapped[i], swapped[j]] = [swapped[j], swapped[i]];
      expect(drive(swapped)).toBeGreaterThanOrEqual(best);
    }
});

test('shuffling gives another plan, the same seed the same one', () => {
  const ids = (seed: number) => dayPlan(near, new Set(), new Set(), { ...options, seed }).stops.map((s) => s.spot.id).join();
  expect(ids(1)).toBe(ids(1));
  expect(new Set([1, 2, 3, 4, 5, 6].map(ids)).size).toBeGreaterThan(1);
  expect(planSeed(new Date('2026-12-22T21:00:00Z'))).toBe(planSeed(new Date('2026-12-23T10:00:00Z')));
});

test('nothing fits: an empty plan instead of a bad one', () => {
  expect(dayPlan([], new Set(), new Set(), options).stops).toEqual([]);
  expect(dayPlan([spot('hike', 57.8, -20.5, { difficulty: 'hard' })], new Set(), new Set(), { ...options, hours: 2, maxDifficulty: 'hard' }).stops).toEqual([]);
});

test('the route opens in Google Maps with every stop in order', () => {
  const plan = dayPlan(near, new Set(), new Set(), { ...options, hours: 8 });
  const url = new URL(mapsUrl(plan.stops.map((s) => s.spot)));
  const last = plan.stops[plan.stops.length - 1].spot.coordinate;
  expect(url.searchParams.get('destination')).toBe(`${last[1]},${last[0]}`);
  expect(url.searchParams.get('waypoints')?.split('|')).toHaveLength(plan.stops.length - 1);
});

test('stays quick with every place of the island', () => {
  const many = Array.from({ length: 300 }, (_, i) => spot(`s${i}`, 57.4 + (i % 20) * 0.015, -20.05 - Math.floor(i / 20) * 0.025));
  dayPlan(many, new Set(), new Set(), { ...options, hours: 8 });
  const started = performance.now();
  for (let i = 0; i < 5; i++) dayPlan(many, new Set(), new Set(), { ...options, hours: 8, seed: i });
  expect((performance.now() - started) / 5).toBeLessThan(60);
});
