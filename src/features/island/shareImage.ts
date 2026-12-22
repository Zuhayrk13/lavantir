import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type Svg from 'react-native-svg';

/** Large enough to stay sharp on Instagram. */
const EXPORT = { width: 1080, height: 1350 };

/** Turns a drawing on screen into a picture and opens the phone's share menu. */
export async function shareSvg(svg: Svg, name: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  const base64 = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Could not make the picture. Please try again.')), 8000);
    svg.toDataURL((data) => {
      clearTimeout(timer);
      resolve(data.replace(/^data:.*?;base64,/, '').replace(/\s/g, ''));
    }, EXPORT);
  });
  const file = new File(Paths.cache, `${name}.png`);
  if (file.exists) file.delete();
  file.create();
  file.write(base64, { encoding: 'base64' });
  await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share your island' });
}
