import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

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

/** Returns a smaller JPEG copy of a local photo. */
export async function compressPhoto(uri: string): Promise<string> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const width = resizeWidth(original.width);
  const image = width ? await ImageManipulator.manipulate(uri).resize({ width }).renderAsync() : original;
  const saved = await image.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  return saved.uri;
}

/** Bytes of a local file, ready to upload. */
export async function readBytes(uri: string): Promise<ArrayBuffer> {
  const bytes = await new File(uri).bytes();
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
