import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';

import { buildMapStyle, FOG_BELOW, seaColor } from '../basemap';
import type { LightPreset } from '../mapStyles';

const PRESETS: LightPreset[] = ['dawn', 'day', 'dusk', 'night'];

test('the map design is valid in every lighting, with and without raised mountains', () => {
  for (const preset of PRESETS)
    for (const terrain of [true, false]) {
      const style = buildMapStyle(preset, { terrain });
      expect(validateStyleMin(style).map((e) => e.message)).toEqual([]);
      expect(style.layers.some((l) => l.id === FOG_BELOW)).toBe(true);
      expect(!!style.terrain).toBe(terrain);
    }
});

test('the map needs no key and no paid service', () => {
  expect(JSON.stringify(buildMapStyle('day', { terrain: true }))).not.toMatch(/mapbox|token|key=/i);
  expect(new Set(PRESETS.map(seaColor)).size).toBe(4);
});
