import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

export { compressPhoto } from './compressPhoto';
export { MAX_PHOTO_WIDTH, resizeTarget, resizeWidth } from './photoSize';

/** <your user id>/<random>-<index>.jpg: storage only accepts uploads into your own folder. The random part cannot be guessed. */
export function photoPath(userId: string, index: number): string {
  return `${userId}/${randomUUID()}-${index}.jpg`;
}

/** Bytes of a local file, ready to upload. */
export async function readBytes(uri: string): Promise<ArrayBuffer> {
  if (Platform.OS === 'web') return (await fetch(uri)).arrayBuffer();
  const bytes = await new File(uri).bytes();
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
