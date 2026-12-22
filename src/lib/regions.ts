import type { Position } from 'geojson';

import shapes from '@/data/districts.json';
import type { LngLat, Spot } from '@/data/types';

import { boundsOf, type Area } from './geo';

/** The nine districts with their borders (© OpenStreetMap contributors). Made by `npm run import:places`. */
export const DISTRICTS = shapes as { name: string; rings: Position[][] }[];

function inRing([lng, lat]: LngLat, ring: Position[]): boolean {
  let inside = false;
  // Plain indexing: unpacking every point is many times slower, and this runs for thousands of them.
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const x1 = ring[i][0];
    const y1 = ring[i][1];
    const x2 = ring[j][0];
    const y2 = ring[j][1];
    if (y1 > lat !== y2 > lat && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}

/** The district a point is in. Islets and reefs outside every border get the closest one. */
export function regionFor(at: LngLat): string {
  const hit = DISTRICTS.find((d) => d.rings.some((r) => inRing(at, r)));
  if (hit) return hit.name;
  let best = DISTRICTS[0].name;
  let bestD = Infinity;
  for (const d of DISTRICTS) {
    for (const ring of d.rings) {
      for (const [x, y] of ring) {
        const dist = (x - at[0]) ** 2 + (y - at[1]) ** 2;
        if (dist < bestD) {
          bestD = dist;
          best = d.name;
        }
      }
    }
  }
  return best;
}

/** The main island: the biggest outline of each district. The others are islets. */
const MAINLAND = DISTRICTS.map((d) => {
  const ring = d.rings.reduce((a, b) => (b.length > a.length ? b : a));
  return { ring, box: boundsOf(ring) };
});
/** Beaches and piers can lie just outside the border line. */
const SHORE_M = 250;

const offshore = new Map<string, boolean>();

/** Whether you need a boat (or a long swim) to get there. Places do not move, so each answer is kept. */
export function isOffshore(at: LngLat): boolean {
  const key = `${at[0]},${at[1]}`;
  let known = offshore.get(key);
  if (known === undefined) {
    known = !nearMainland(at);
    offshore.set(key, known);
  }
  return known;
}

function nearMainland(at: LngLat): boolean {
  const kx = 111_320 * Math.cos((at[1] * Math.PI) / 180);
  const ky = 110_574;
  const margin = SHORE_M / kx;
  const around = MAINLAND.filter(
    ({ box: { sw, ne } }) => at[0] > sw[0] - margin && at[0] < ne[0] + margin && at[1] > sw[1] - margin && at[1] < ne[1] + margin,
  );
  if (around.some(({ ring }) => inRing(at, ring))) return true;
  return around.some(({ ring }) => {
    for (let i = 1; i < ring.length; i++) {
      // Distance to this piece of coast, in metres.
      const ax = (ring[i - 1][0] - at[0]) * kx;
      const ay = (ring[i - 1][1] - at[1]) * ky;
      const dx = (ring[i][0] - at[0]) * kx - ax;
      const dy = (ring[i][1] - at[1]) * ky - ay;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(ax + t * dx, ay + t * dy) <= SHORE_M) return true;
    }
    return false;
  });
}

export type DistrictProgress = { name: string; spots: Spot[]; found: number; total: number; complete: boolean };

/** Approved places per district and how many are discovered. Districts without places are left out. */
export function districtProgress(spots: Spot[], discoveredIds: Set<string>): DistrictProgress[] {
  return DISTRICTS.map(({ name }) => {
    const mine = spots.filter((s) => s.region === name && (s.status ?? 'approved') === 'approved');
    const found = mine.filter((s) => discoveredIds.has(s.id)).length;
    return { name, spots: mine, found, total: mine.length, complete: mine.length > 0 && found === mine.length };
  }).filter((d) => d.total > 0);
}

/** A box around a district that stays inside the map limits. */
export function districtBounds(name: string): { sw: LngLat; ne: LngLat } {
  return boundsOf(DISTRICTS.find((d) => d.name === name)?.rings.flat() ?? []);
}

/** Distance between the lines used to measure areas (about 110 m). */
const ROW_DEG = 0.001;

/** For each horizontal line, the longitudes where it crosses the rings, from west to east. */
function crossings(rings: Position[][]): Map<number, number[]> {
  const rows = new Map<number, number[]>();
  for (const ring of rings) {
    for (let i = 1; i < ring.length; i++) {
      const [x1, y1] = ring[i - 1];
      const [x2, y2] = ring[i];
      const top = Math.max(y1, y2) / ROW_DEG;
      for (let row = Math.ceil(Math.min(y1, y2) / ROW_DEG); row < top; row++) {
        const x = x1 + ((x2 - x1) * (row * ROW_DEG - y1)) / (y2 - y1);
        const line = rows.get(row);
        if (line) line.push(x);
        else rows.set(row, [x]);
      }
    }
  }
  rows.forEach((line) => line.sort((a, b) => a - b));
  return rows;
}

let land: { rows: Map<number, number[]>[]; size: number } | null = null;

/** How much of the land is uncovered, from 0 to 100. Colour that falls in the sea does not count. */
export function clearedPercent(revealed: Area | null): number {
  if (!revealed) return 0;
  if (!land) {
    const rows = DISTRICTS.flatMap((d) => d.rings.map((r) => crossings([r])));
    let size = 0;
    for (const ring of rows) {
      ring.forEach((l) => {
        for (let i = 1; i < l.length; i += 2) size += l[i] - l[i - 1];
      });
    }
    land = { rows, size };
  }
  const { geometry } = revealed;
  const open = crossings(geometry.type === 'Polygon' ? geometry.coordinates : geometry.coordinates.flat());
  let cleared = 0;
  for (const ring of land.rows) {
    ring.forEach((l, row) => {
      const o = open.get(row);
      if (!o) return;
      for (let i = 1; i < l.length; i += 2) {
        for (let j = 1; j < o.length; j += 2) {
          cleared += Math.max(0, Math.min(l[i], o[j]) - Math.max(l[i - 1], o[j - 1]));
        }
      }
    });
  }
  const percent = (cleared / land.size) * 100;
  // Merging the shapes leaves tiny rounding gaps, which must not turn a finished island into 99%.
  return percent > 99.9 ? 100 : percent;
}
