import type { Position } from 'geojson';

import type { LngLat, Spot } from '@/data/types';
import { MAX_REVEAL_RADIUS_M, revealRadii } from '@/lib/geo';
import { districtProgress, DISTRICTS } from '@/lib/regions';

/** Drawing units. The island is taller than wide; everything else follows from this width. */
const WIDTH = 300;
const PAD = 6;
/** Small areas would be invisible on a drawing this size. */
const MIN_RADIUS = 6;

// The frame fits the main island. The uninhabited islets far to the north would make it a third smaller.
const FAR_NORTH = -19.97;
const nearby = DISTRICTS.map((d) => ({ name: d.name, rings: d.rings.filter((r) => r[0][1] < FAR_NORTH) }));
const points = nearby.flatMap((d) => d.rings.flat());
const lngs = points.map((p) => p[0]);
const lats = points.map((p) => p[1]);
const west = Math.min(...lngs);
const north = Math.max(...lats);
// A degree of longitude is shorter than one of latitude this far from the equator.
const stretch = 1 / Math.cos((((Math.min(...lats) + north) / 2) * Math.PI) / 180);
const scale = (WIDTH - 2 * PAD) / (Math.max(...lngs) - west);

/** Where a place is on the drawing. */
export function project([lng, lat]: LngLat | Position): [number, number] {
  return [PAD + (lng - west) * scale, PAD + (north - lat) * scale * stretch];
}

const round = (n: number) => Math.round(n * 10) / 10;
const toPath = (ring: Position[]) => `M${ring.map((p) => project(p).map(round).join(' ')).join('L')}Z`;

const districts = nearby.map((d) => ({ name: d.name, d: d.rings.map(toPath).join('') }));

/** Mauritius without its far northern islets, as SVG paths (borders © OpenStreetMap contributors). */
export const ISLAND = {
  width: WIDTH,
  height: Math.ceil(PAD * 2 + (north - Math.min(...lats)) * scale * stretch),
  districts,
  land: districts.map((d) => d.d).join(''),
};

export type IslandArea = { circles: { id: string; x: number; y: number; r: number; /** Outside the drawing: shown as a dot at its edge. */ offshore: boolean }[]; complete: Set<string> };

/** The parts of the drawing that are in colour: a circle per discovered place, and finished districts. */
export function islandArea(spots: Pick<Spot, 'id' | 'coordinate' | 'region'>[], discoveredIds: Set<string>): IslandArea {
  const radii = revealRadii(spots);
  const perMeter = (scale * stretch) / 110_574;
  return {
    circles: spots
      .filter((s) => discoveredIds.has(s.id))
      .map((s) => {
        const [x, y] = project(s.coordinate);
        if (y < PAD) return { id: s.id, x, y: PAD, r: 4, offshore: true };
        return { id: s.id, x, y, offshore: false, r: Math.max(MIN_RADIUS, (radii.get(s.id) ?? MAX_REVEAL_RADIUS_M) * perMeter) };
      }),
    complete: new Set(districtProgress(spots as Spot[], discoveredIds).filter((d) => d.complete).map((d) => d.name)),
  };
}

/** One or two lines for a place name in a drawing, where text does not wrap by itself. */
export function wrapName(name: string, max: number): string[] {
  const words = name.split(' ');
  if (name.length <= max || words.length === 1) return [name];
  // The split that makes both lines most alike.
  let best = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const diff = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
    if (diff < bestDiff) [best, bestDiff] = [i, diff];
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}
