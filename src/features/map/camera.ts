import type { LngLat, Spot } from '@/data/types';
import { distanceMeters } from '@/lib/geo';

export const ISLAND_OVERVIEW = {
  centerCoordinate: [57.57, -20.27] as LngLat,
  zoomLevel: 9.5,
  pitch: 50,
  heading: -15,
};

/** The camera can never leave this box or zoom out past MIN_ZOOM, so only Mauritius is ever on screen. */
export const CAMERA_BOUNDS = {
  sw: [57.05, -20.75] as LngLat,
  ne: [58.05, -19.75] as LngLat,
};
export const MIN_ZOOM = 8.6;

export const FLY_IN_START = {
  centerCoordinate: [57.55, -20.25] as LngLat,
  zoomLevel: MIN_ZOOM,
  pitch: 0,
  heading: 0,
};

export const FLY_IN_DURATION_MS = 3000;

/** One orbit step: the camera turns ORBIT_STEP_DEG every ORBIT_STEP_MS (a full circle in ~90 s). */
export const ORBIT_STEP_DEG = 16;
export const ORBIT_STEP_MS = 4000;

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Stable per-spot heading in -40..40 so each fly-to feels different. */
export function headingForSpot(spot: Pick<Spot, 'id'>): number {
  return (hash(spot.id) % 81) - 40;
}

/** Steep, close 3D view of a spot: the "you are there" shot. */
export function cameraForSpot(spot: Spot) {
  return {
    centerCoordinate: spot.coordinate,
    zoomLevel: 15.2 as const,
    pitch: 68 as const,
    heading: headingForSpot(spot),
    animationDuration: 2400 as const,
  };
}

/** Lighter, wider view used while browsing the spot cards. */
export function previewCameraForSpot(spot: Spot) {
  return {
    centerCoordinate: spot.coordinate,
    zoomLevel: 12.8 as const,
    pitch: 55 as const,
    heading: headingForSpot(spot),
    animationDuration: 1400 as const,
  };
}

/** Frames a box (a district, the places of a challenge) in the part of the screen the cards leave free. */
export function cameraForBounds({ sw, ne }: { sw: LngLat; ne: LngLat }) {
  const VIEW_PX = 300;
  const span = Math.max(ne[0] - sw[0], ne[1] - sw[1], 0.02);
  const zoom = Math.log2((VIEW_PX * 360) / (512 * span));
  return {
    centerCoordinate: [(sw[0] + ne[0]) / 2, (sw[1] + ne[1]) / 2] as LngLat,
    zoomLevel: Math.max(MIN_ZOOM, Math.min(14, zoom)),
    pitch: 35,
    heading: 0,
    animationDuration: 1600,
  };
}

/** Up to `max` places spread over the island, ordered as a loop around it. */
export function tourStops(spots: Spot[], max: number): Spot[] {
  if (!spots.length) return [];
  const picked = [spots[0]];
  while (picked.length < Math.min(max, spots.length)) {
    // The place furthest from everything picked so far.
    let best: Spot | null = null;
    let bestD = -1;
    for (const s of spots) {
      if (picked.includes(s)) continue;
      const d = Math.min(...picked.map((p) => distanceMeters(p.coordinate, s.coordinate)));
      if (d > bestD) [best, bestD] = [s, d];
    }
    picked.push(best!);
  }
  const [cx, cy] = ISLAND_OVERVIEW.centerCoordinate;
  const angle = (s: Spot) => Math.atan2(s.coordinate[1] - cy, s.coordinate[0] - cx);
  return picked.sort((a, b) => angle(b) - angle(a));
}
