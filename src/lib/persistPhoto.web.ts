import { compressPhoto } from './compressPhoto';

/** Demo mode only: a chosen file disappears when the page is reloaded, so keep the (shrunk) picture itself. */
export async function persistPhoto(uri: string): Promise<string> {
  const blob = await (await fetch(await compressPhoto(uri))).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
