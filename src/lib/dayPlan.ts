import type { Difficulty, LngLat, Spot, SpotCategory } from '@/data/types';

import { isOffshore } from './regions';

export type PlanOptions = {
  start: LngLat;
  hours: number;
  maxDifficulty: Difficulty;
  freeOnly: boolean;
  /** Empty: every type. */
  categories: Set<SpotCategory>;
  /** The same seed gives the same plan. */
  seed: number;
};
export type PlanStop = { spot: Spot; driveMinutes: number; visitMinutes: number };
export type DayPlan = { stops: PlanStop[]; backMinutes: number; totalMinutes: number };

/** Middle of the visit times shown on the cards. */
export const VISIT_MINUTES: Record<Difficulty, number> = { easy: 45, moderate: 150, hard: 300 };
const LEVEL: Record<Difficulty, number> = { easy: 0, moderate: 1, hard: 2 };
/** More would be a race, not a day out (and Google Maps routes only take a few stops). */
const MAX_STOPS = 6;

/** Rough: the roads of Mauritius are about 1.4 times the straight line, at some 38 km/h on average, plus parking. */
export function driveMinutes(a: LngLat, b: LngLat): number {
  // Flat-map distance: exact to a few metres on an island this small, and quick enough to try thousands of routes.
  const meters = Math.hypot((a[0] - b[0]) * 104_420, (a[1] - b[1]) * 110_700);
  return Math.round(((meters * 1.4) / 38_000) * 60 + 5);
}

/** One plan per day (Mauritius time), so opening the screen twice does not lose the one you liked. */
export const planSeed = (now: Date) => Math.floor((now.getTime() + 4 * 3_600_000) / 86_400_000);

function random(seed: number): () => number {
  let a = seed * 2654435761;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const drive = (start: LngLat, order: Spot[]) =>
  order.reduce((sum, s, i) => sum + driveMinutes(i ? order[i - 1].coordinate : start, s.coordinate), 0) +
  driveMinutes(order[order.length - 1].coordinate, start);

/** The shortest loop from the start through all of them. With six stops at most, trying every order is quick. */
function bestOrder(start: LngLat, spots: Spot[]): Spot[] {
  let best = spots;
  let bestTime = Infinity;
  const go = (done: Spot[], left: Spot[], time: number) => {
    if (time >= bestTime) return;
    const from = done.length ? done[done.length - 1].coordinate : start;
    if (!left.length) {
      const total = time + driveMinutes(from, start);
      if (total < bestTime) [best, bestTime] = [done, total];
      return;
    }
    for (const s of left) go([...done, s], left.filter((x) => x !== s), time + driveMinutes(from, s.coordinate));
  };
  go([], spots, 0);
  return best;
}

/**
 * A round trip of new places that fits in the time: near each other, varied, saved ones first.
 * Times are estimates, so the screen should say "about".
 */
export function dayPlan(spots: Spot[], discoveredIds: Set<string>, savedIds: Set<string>, options: PlanOptions): DayPlan {
  const { start, hours, maxDifficulty, freeOnly, categories, seed } = options;
  const rand = random(seed);
  const budget = hours * 60;
  const pool = spots.filter(
    (s) =>
      (s.status ?? 'approved') === 'approved' &&
      !discoveredIds.has(s.id) &&
      // Nobody can drive to an islet, and boats have their own timetable.
      !isOffshore(s.coordinate) &&
      LEVEL[s.difficulty] <= LEVEL[maxDifficulty] &&
      (!freeOnly || s.entryFee === 'free') &&
      (!categories.size || categories.has(s.category)),
  );
  const luck = new Map(pool.map((s) => [s.id, rand()]));
  const visits = (list: Spot[]) => list.reduce((m, s) => m + VISIT_MINUTES[s.difficulty], 0);

  let order: Spot[] = [];
  while (order.length < MAX_STOPS) {
    const spent = order.length ? drive(start, order) + visits(order) : 0;
    let pick: { at: number; spot: Spot; score: number } | null = null;
    for (const s of pool) {
      if (order.includes(s)) continue;
      // The cheapest moment on the way to stop here, and how much longer that makes the drive.
      let at = 0;
      let detour = Infinity;
      for (let i = 0; i <= order.length; i++) {
        const from = i ? order[i - 1].coordinate : start;
        const to = i < order.length ? order[i].coordinate : start;
        const extra = driveMinutes(from, s.coordinate) + driveMinutes(s.coordinate, to) - (order.length ? driveMinutes(from, to) : 0);
        if (extra < detour) [at, detour] = [i, extra];
      }
      if (spent + detour + VISIT_MINUTES[s.difficulty] > budget) continue;
      const same = order.filter((o) => o.category === s.category).length;
      // Minutes on the road count against a place; saved places and variety count for it.
      const score = -detour + (savedIds.has(s.id) ? 60 : 0) - same * 12 + luck.get(s.id)! * 30;
      if (!pick || score > pick.score) pick = { at, spot: s, score };
    }
    if (!pick) break;
    order = [...order.slice(0, pick.at), pick.spot, ...order.slice(pick.at)];
  }
  if (!order.length) return { stops: [], backMinutes: 0, totalMinutes: 0 };

  order = bestOrder(start, order);
  const stops = order.map((spot, i) => ({
    spot,
    driveMinutes: driveMinutes(i ? order[i - 1].coordinate : start, spot.coordinate),
    visitMinutes: VISIT_MINUTES[spot.difficulty],
  }));
  return { stops, backMinutes: driveMinutes(order[order.length - 1].coordinate, start), totalMinutes: drive(start, order) + visits(order) };
}

/** The whole route in Google Maps, starting from where the phone is. */
export function mapsUrl(stops: Pick<Spot, 'coordinate'>[]): string {
  const at = stops.map((s) => `${s.coordinate[1]},${s.coordinate[0]}`);
  const between = at.slice(0, -1).join('|');
  return `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${at[at.length - 1]}${between ? `&waypoints=${encodeURIComponent(between)}` : ''}`;
}
