import { palette } from './theme/tokens';

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** How well two #rrggbb colours can be told apart: 4.5 is the minimum for text, 3 for icons and large text. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** White or near-black text, whichever is readable on this colour. */
export const textOn = (background: string): string => (contrast(palette.white, background) >= 4.2 ? palette.white : palette.n900);

/** The same colour, only as much darker as white text or icons on it need. */
export function darkEnoughForWhite(color: string, ratio = 4.5): string {
  let out = color;
  for (let keep = 0.97; keep > 0.2 && contrast(palette.white, out) < ratio; keep -= 0.03) {
    out = `#${channels(color).map((v) => Math.round(v * keep).toString(16).padStart(2, '0')).join('')}`;
  }
  return out;
}
