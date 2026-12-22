import { JPEG_QUALITY, resizeTarget } from './photoSize';

/** Returns a smaller JPEG copy of a chosen photo, drawn by the browser itself. */
export async function compressPhoto(uri: string): Promise<string> {
  const image = new Image();
  image.src = uri;
  await image.decode().catch(() => {
    throw new Error('This browser cannot open that photo. Try a JPG or PNG.');
  });
  const { naturalWidth: w, naturalHeight: h } = image;
  const target = resizeTarget(w, h);
  const scale = !target ? 1 : 'width' in target ? target.width / w : target.height / h;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
  if (!blob) throw new Error('Could not prepare the photo. Please try again.');
  return URL.createObjectURL(blob);
}
