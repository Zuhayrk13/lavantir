/** Photos are shrunk before upload to keep within the free storage plan (about 200–300 KB each). */
export const MAX_PHOTO_WIDTH = 1280;
export const JPEG_QUALITY = 0.7;

/** The width to resize to, or null when the photo is already small enough. */
export function resizeWidth(width: number, max = MAX_PHOTO_WIDTH): number | null {
  return width > max ? max : null;
}

/** Which side to shrink to the limit (the longer one), or null when the photo is already small enough. */
export function resizeTarget(width: number, height: number, max = MAX_PHOTO_WIDTH): { width: number } | { height: number } | null {
  if (Math.max(width, height) <= max) return null;
  return width >= height ? { width: max } : { height: max };
}
