import type { LightMode, MapStyleName } from '@/data/prefs';

export type LightPreset = 'dawn' | 'day' | 'dusk' | 'night';

export const STYLE_URLS: Record<MapStyleName, string> = {
  standard: 'mapbox://styles/mapbox/standard',
  satellite: 'mapbox://styles/mapbox/standard-satellite',
};

/** Mauritius is UTC+4 all year (no daylight saving). */
export function mauritiusHour(date: Date): number {
  return (date.getUTCHours() + 4 + date.getUTCMinutes() / 60) % 24;
}

/** Map lighting that matches the real sky in Mauritius right now, unless the user picked one. */
export function lightPresetFor(mode: LightMode, date = new Date()): LightPreset {
  if (mode !== 'auto') return mode;
  const h = mauritiusHour(date);
  if (h >= 5 && h < 6.75) return 'dawn';
  if (h >= 6.75 && h < 17.5) return 'day';
  if (h >= 17.5 && h < 19) return 'dusk';
  return 'night';
}

/**
 * Water colour for the Standard style. The world mask uses the same colour so the open sea
 * blends into it and nothing outside Mauritius shows.
 */
export const WATER_COLOR = '#74c6dc';
export const SATELLITE_SEA = '#0b2e45';

export const LIGHT_LABEL: Record<LightMode, string> = {
  auto: 'Live light',
  dawn: 'Dawn',
  day: 'Day',
  dusk: 'Dusk',
  night: 'Night',
};

export const LIGHT_ORDER: LightMode[] = ['auto', 'dawn', 'day', 'dusk', 'night'];

/** `over` painted on `base` with this opacity, both as #rrggbb. */
export function mixColors(base: string, over: string, opacity: number): string {
  const part = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) => Math.round(part(base, i) * (1 - opacity) + part(over, i) * opacity).toString(16).padStart(2, '0'))
    .join('')}`;
}
