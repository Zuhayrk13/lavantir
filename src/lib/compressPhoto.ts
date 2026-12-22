import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Image } from 'react-native';

import { JPEG_QUALITY, MAX_PHOTO_WIDTH, resizeTarget } from './photoSize';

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
