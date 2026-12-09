import type { LngLat, Spot } from '@/data/types';

export const ISLAND_OVERVIEW = {
  centerCoordinate: [57.55, -20.25] as LngLat,
  zoomLevel: 9.4,
  pitch: 45,
  heading: -15,
};

export const FLY_IN_START = {
  centerCoordinate: [57.55, -20.25] as LngLat,
  zoomLevel: 7,
  pitch: 0,
  heading: 0,
};

export const FLY_IN_DURATION_MS = 2500;

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Tilted close-up of a spot; heading varies per spot so each fly-to feels different. */
export function cameraForSpot(spot: Spot) {
  return {
    centerCoordinate: spot.coordinate,
    zoomLevel: 14.5 as const,
    pitch: 62 as const,
    heading: (hash(spot.id) % 81) - 40,
    animationDuration: 1800 as const,
  };
}
