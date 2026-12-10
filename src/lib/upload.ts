import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Image } from 'react-native';

/** Photos are shrunk before upload to keep within the free storage plan (about 200–300 KB each). */
export const MAX_PHOTO_WIDTH = 1280;
const JPEG_QUALITY = 0.7;

/** The width to resize to, or null when the photo is already small enough. */
export function resizeWidth(width: number, max = MAX_PHOTO_WIDTH): number | null {
  return width > max ? max : null;
}

/** <your user id>/<random>-<index>.jpg: storage only accepts uploads into your own folder. */
export function photoPath(userId: string, index: number): string {
  const rand = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${userId}/${rand}-${index}.jpg`;
}

/** Which side to shrink to the limit (the longer one), or null when the photo is already small enough. */
export function resizeTarget(width: number, height: number, max = MAX_PHOTO_WIDTH): { width: number } | { height: number } | null {
  if (Math.max(width, height) <= max) return null;
  return width >= height ? { width: max } : { height: max };
}

const sizeOf = (uri: string) =>
  new Promise<{ width: number; height: number }>((resolve, reject) =>
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject),
  );

/** Returns a smaller JPEG copy of a local photo. Reads the size first so huge photos are never fully decoded. */
export async function compressPhoto(uri: string): Promise<string> {
  const size = await sizeOf(uri).catch(() => null);
  // If the size can't be read, shrink anyway: a phone photo is almost always bigger than the limit.
  const target = size ? resizeTarget(size.width, size.height) : { width: MAX_PHOTO_WIDTH };
  const context = ImageManipulator.manipulate(uri);
  const image = await (target ? context.resize(target) : context).renderAsync();
  const saved = await image.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  return saved.uri;
}

/** Bytes of a local file, ready to upload. */
export async function readBytes(uri: string): Promise<ArrayBuffer> {
  const bytes = await new File(uri).bytes();
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
