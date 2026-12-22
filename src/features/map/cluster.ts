import type { LngLat, Spot } from '@/data/types';

/** Pins closer together than this on screen are grouped, so a tap always has one clear target. */
const GROUP_PX = 56;
/** How much the usual tilt (about 50°) flattens the map. */
const TILT = 0.7;
export const MAX_GROUP_ZOOM = 17;

export type PinGroup = { id: string; center: LngLat; spots: Spot[] };

/** Map zoom rounded down to half steps: pins regroup only when this changes. */
export const zoomStep = (zoom: number) => Math.floor(zoom * 2) / 2;

function project([lng, lat]: LngLat, zoom: number): [number, number] {
  const size = 512 * 2 ** zoom;
  const sin = Math.sin((lat * Math.PI) / 180);
  return [((lng + 180) / 360) * size, (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size];
}

/** Two pins on screen. The map is tilted, which squeezes them together from top to bottom. */
const overlap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, (a.y - b.y) * TILT) < GROUP_PX;

/** Groups places whose pins would overlap at this zoom. `keepId` (the selected place) always stays on its own. */
export function groupPins(spots: Spot[], zoom: number, keepId?: string): PinGroup[] {
  type Pin = { spots: Spot[]; x: number; y: number };
  const own: Pin[] = [];
  const groups: Pin[] = [];
  /** A group is drawn in the middle of its places, so taking one in can make it touch another group. */
  const add = (pin: Pin) => {
    const i = groups.findIndex((g) => overlap(g, pin));
    if (i < 0) return void groups.push(pin);
    const [g] = groups.splice(i, 1);
    const [n, m] = [g.spots.length, pin.spots.length];
    add({ spots: [...g.spots, ...pin.spots], x: (g.x * n + pin.x * m) / (n + m), y: (g.y * n + pin.y * m) / (n + m) });
  };
  for (const spot of spots) {
    const [x, y] = project(spot.coordinate, zoom);
    if (spot.id === keepId) own.push({ spots: [spot], x, y });
    else add({ spots: [spot], x, y });
  }
  return [...groups, ...own].map(({ spots: members }) => ({
    id: members.length > 1 ? `group-${members[0].id}-${members.length}` : members[0].id,
    spots: members,
    center: [
      members.reduce((sum, s) => sum + s.coordinate[0], 0) / members.length,
      members.reduce((sum, s) => sum + s.coordinate[1], 0) / members.length,
    ],
  }));
}

/** The zoom at which a group falls apart (what tapping it should zoom to). */
export function zoomToSplit(group: PinGroup, from: number): number {
  let zoom = zoomStep(from) + 1;
  while (zoom < MAX_GROUP_ZOOM && groupPins(group.spots, zoom).length < 2) zoom += 0.5;
  // A touch past the step, so rounding cannot put the pins back together.
  return zoom + 0.1;
}

/** Metres from the middle of the screen within which pins are drawn (the rest are far off screen). */
export function drawDistanceM(zoom: number): number {
  return (78_271 / 2 ** zoom) * 400 * 6;
}
