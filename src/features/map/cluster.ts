import type { LngLat, Spot } from '@/data/types';

/** Pins closer together than this on screen are grouped, so a tap always has one clear target. */
const GROUP_PX = 56;
export const MAX_GROUP_ZOOM = 17;

export type PinGroup = { id: string; center: LngLat; spots: Spot[] };

/** Map zoom rounded down to half steps: pins regroup only when this changes. */
export const zoomStep = (zoom: number) => Math.floor(zoom * 2) / 2;

function project([lng, lat]: LngLat, zoom: number): [number, number] {
  const size = 512 * 2 ** zoom;
  const sin = Math.sin((lat * Math.PI) / 180);
  return [((lng + 180) / 360) * size, (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size];
}

/** Groups places whose pins would overlap at this zoom. `keepId` (the selected place) always stays on its own. */
export function groupPins(spots: Spot[], zoom: number, keepId?: string): PinGroup[] {
  const groups: (PinGroup & { x: number; y: number })[] = [];
  for (const spot of spots) {
    const [x, y] = project(spot.coordinate, zoom);
    const near =
      spot.id === keepId
        ? undefined
        : groups.find((g) => g.spots[0].id !== keepId && Math.hypot(g.x - x, g.y - y) < GROUP_PX);
    if (near) near.spots.push(spot);
    else groups.push({ id: spot.id, center: spot.coordinate, spots: [spot], x, y });
  }
  return groups.map(({ id, spots: members }) => ({
    id: members.length > 1 ? `group-${id}-${members.length}` : id,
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
