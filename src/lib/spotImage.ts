import type { LngLat } from '@/data/types';
import { getMapboxToken } from '@/features/map/config';

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * A real aerial photo of a place, from the Mapbox Static Images API (satellite imagery).
 * Used as the spot's picture until we have licensed ground-level photos.
 * Must be shown with Mapbox/Maxar attribution somewhere on screen (see SpotImage).
 */
export function aerialImageUrl(
  id: string,
  [lng, lat]: LngLat,
  { width, height, zoom = 15.2 }: { width: number; height: number; zoom?: number },
): string | null {
  const token = getMapboxToken();
  if (!token) return null;
  const w = Math.min(1280, Math.round(width));
  const h = Math.min(1280, Math.round(height));
  const bearing = hash(id) % 360;
  return `https://api.mapbox.com/styles/v1/mapbox/satellite-v9/static/${lng},${lat},${zoom},${bearing}/${w}x${h}@2x?access_token=${token}&attribution=false&logo=false`;
}
