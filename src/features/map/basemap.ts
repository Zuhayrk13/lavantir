import type { LayerSpecification, StyleSpecification } from '@maplibre/maplibre-gl-style-spec';

import type { LightPreset } from './mapStyles';

/** Free map data (OpenStreetMap), no key needed. Its credit must stay visible on the map. */
const TILES = 'https://tiles.openfreemap.org/planet';
const FONTS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
/** Our own height map of Mauritius (scripts/make-heights.py), served by the website. Phones use it too. */
export const WEBSITE = 'https://laventir.expo.app';
const HEIGHTS_BOX: [number, number, number, number] = [57.28, -20.56, 57.85, -19.78];
const HEIGHTS_CREDIT = 'Heights: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank">Mapzen, SRTM</a>';

type Palette = {
  land: string;
  farm: string;
  grass: string;
  wood: string;
  sand: string;
  urban: string;
  water: string;
  river: string;
  building: string;
  road: string;
  mainRoad: string;
  roadEdge: string;
  path: string;
  border: string;
  text: string;
  mutedText: string;
  halo: string;
  waterText: string;
  shadow: string;
  light: string;
  sky: string;
  horizon: string;
};

const PALETTES: Record<LightPreset, Palette> = {
  dawn: {
    land: '#EFE6DC', farm: '#E3DDC4', grass: '#CBD9AE', wood: '#A3C194', sand: '#F7E3C4', urban: '#E8DDD6',
    water: '#7FBFD2', river: '#7FBFD2', building: '#E6D5CB', road: '#FFFFFF', mainRoad: '#FFE3B8', roadEdge: '#D9C6B8',
    path: '#B9977C', border: '#C9AFA0', text: '#3E3440', mutedText: '#6E606C', halo: '#FFF6EE', waterText: '#2C6B80',
    shadow: '#6B4F63', light: '#FFE2C2', sky: '#F3B9A0', horizon: '#FBE3CF',
  },
  day: {
    land: '#EEF1E6', farm: '#E2EACB', grass: '#C6E2A6', wood: '#97CB8B', sand: '#FBEBC6', urban: '#E6E8E4',
    water: '#6CC5D9', river: '#6CC5D9', building: '#E1DED6', road: '#FFFFFF', mainRoad: '#FFE59E', roadEdge: '#CDD3CB',
    path: '#A98F6B', border: '#A9B7AF', text: '#1F2A2A', mutedText: '#56645F', halo: '#FFFFFF', waterText: '#1D6C80',
    shadow: '#3D5F4B', light: '#FFFFFF', sky: '#8CCDE8', horizon: '#E6F5F8',
  },
  dusk: {
    land: '#6E5F78', farm: '#74677A', grass: '#66706F', wood: '#4F6764', sand: '#A4877F', urban: '#76667F',
    water: '#3E5C86', river: '#4A6A94', building: '#8B7790', road: '#A08EA6', mainRoad: '#E0A982', roadEdge: '#5B4D66',
    path: '#C7A89C', border: '#9A86A0', text: '#FFF4EA', mutedText: '#E0D2DA', halo: '#4A3D55', waterText: '#BBD3EE',
    shadow: '#2A2140', light: '#F0B08A', sky: '#5D4B7E', horizon: '#EE9C77',
  },
  night: {
    land: '#18222B', farm: '#1A252C', grass: '#1A2C2C', wood: '#163029', sand: '#2C3134', urban: '#1D2833',
    water: '#0A1522', river: '#0F2032', building: '#2A3845', road: '#33424F', mainRoad: '#5A5F5C', roadEdge: '#121A21',
    path: '#4D5A5F', border: '#43535F', text: '#E8EFF2', mutedText: '#A9B8BF', halo: '#0D151C', waterText: '#6F9DBB',
    shadow: '#02060A', light: '#3E5566', sky: '#050B14', horizon: '#142536',
  },
};

/** The colour of the sea, also used outside Mauritius so nothing else shows. */
export const seaColor = (preset: LightPreset): string => PALETTES[preset].water;

/** Everything from here on (buildings, names) is drawn above the fog, so the map stays readable. */
export const FOG_BELOW = 'buildings';

const NAME = ['coalesce', ['get', 'name:latin'], ['get', 'name']] as unknown as string;
const roadWidth = (at10: number, at14: number, at18: number) =>
  ['interpolate', ['exponential', 1.5], ['zoom'], 9, at10, 14, at14, 18, at18] as unknown as number;

/** Laventir's own map: calm land, clear roads and names, no shops or other icons that look like our pins. */
export function buildMapStyle(preset: LightPreset, { terrain, website = WEBSITE }: { terrain: boolean; website?: string }): StyleSpecification {
  const c = PALETTES[preset];
  const heights = {
    type: 'raster-dem' as const,
    tiles: [`${website}/heights/{z}/{x}/{y}.png`],
    encoding: 'terrarium' as const,
    tileSize: 512,
    minzoom: 7,
    maxzoom: 11,
    bounds: HEIGHTS_BOX,
    attribution: HEIGHTS_CREDIT,
  };
  const fill = (id: string, layer: string, color: string, filter?: unknown): LayerSpecification =>
    ({ id, type: 'fill', source: 'map', 'source-layer': layer, ...(filter ? { filter } : null), paint: { 'fill-color': color } }) as LayerSpecification;
  /** A road and, underneath, a slightly wider line that gives it an edge. */
  const road = (id: string, classes: string[], color: string, width: number, minzoom: number): LayerSpecification[] => {
    const line = (layerId: string, lineColor: string, from: number, lineWidth: number) =>
      ({
        id: layerId,
        type: 'line',
        source: 'map',
        'source-layer': 'transportation',
        minzoom: from,
        filter: ['all', ['==', ['geometry-type'], 'LineString'], ['match', ['get', 'class'], classes, true, false]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': lineColor, 'line-width': lineWidth },
      }) as LayerSpecification;
    return [
      line(`${id}-edge`, c.roadEdge, Math.max(minzoom, 11), roadWidth(width * 0.35 + 0.8, width * 1.25 + 1.4, width * 7 + 3)),
      line(id, color, minzoom, roadWidth(width * 0.35, width * 1.25, width * 7)),
    ];
  };
  const label = (
    id: string,
    layer: string,
    filter: unknown,
    size: unknown,
    options: { bold?: boolean; muted?: boolean; minzoom?: number; color?: string; italic?: boolean; line?: boolean } = {},
  ): LayerSpecification =>
    ({
      id,
      type: 'symbol',
      source: 'map',
      'source-layer': layer,
      minzoom: options.minzoom ?? 0,
      ...(filter ? { filter } : null),
      layout: {
        'text-field': NAME,
        'text-font': [options.bold ? 'Noto Sans Bold' : options.italic ? 'Noto Sans Italic' : 'Noto Sans Regular'],
        'text-size': size,
        'text-max-width': 8,
        ...(options.line ? { 'symbol-placement': 'line' } : null),
      },
      paint: {
        'text-color': options.color ?? (options.muted ? c.mutedText : c.text),
        'text-halo-color': c.halo,
        'text-halo-width': 1.4,
      },
    }) as LayerSpecification;
  const placeSize = (small: number, large: number) => ['interpolate', ['linear'], ['zoom'], 9, small, 14, large];

  return {
    version: 8,
    glyphs: FONTS,
    sources: {
      map: { type: 'vector', url: TILES },
      heights,
      // The browser needs it twice: one source cannot both shade and raise the land well.
      ...(terrain ? { terrain: heights } : null),
    },
    ...(terrain
      ? {
          terrain: { source: 'terrain', exaggeration: 1.5 },
          sky: { 'sky-color': c.sky, 'horizon-color': c.horizon, 'fog-color': c.horizon, 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85 },
        }
      : null),
    light: { anchor: 'viewport', color: c.light, intensity: preset === 'night' ? 0.25 : 0.4 },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': c.land } },
      fill('farm', 'landcover', c.farm, ['==', ['get', 'class'], 'farmland']),
      fill('grass', 'landcover', c.grass, ['match', ['get', 'class'], ['grass', 'wetland'], true, false]),
      fill('urban', 'landuse', c.urban, ['match', ['get', 'class'], ['residential', 'commercial', 'industrial', 'retail', 'suburb', 'neighbourhood'], true, false]),
      fill('green', 'landuse', c.grass, ['match', ['get', 'class'], ['cemetery', 'pitch', 'playground', 'zoo', 'theme_park'], true, false]),
      fill('park', 'park', c.grass),
      fill('wood', 'landcover', c.wood, ['==', ['get', 'class'], 'wood']),
      fill('sand', 'landcover', c.sand, ['==', ['get', 'class'], 'sand']),
      {
        id: 'relief',
        type: 'hillshade',
        source: 'heights',
        paint: {
          'hillshade-shadow-color': c.shadow,
          'hillshade-highlight-color': c.light,
          'hillshade-accent-color': c.shadow,
          'hillshade-exaggeration': preset === 'night' ? 0.5 : 0.42,
        },
      },
      fill('water', 'water', c.water),
      {
        id: 'river',
        type: 'line',
        source: 'map',
        'source-layer': 'waterway',
        minzoom: 10,
        paint: { 'line-color': c.river, 'line-width': roadWidth(0.6, 1.6, 6) },
      },
      {
        id: 'path',
        type: 'line',
        source: 'map',
        'source-layer': 'transportation',
        minzoom: 13,
        filter: ['match', ['get', 'class'], ['path', 'track'], true, false],
        paint: { 'line-color': c.path, 'line-width': roadWidth(0.4, 1, 3), 'line-dasharray': [2, 1.5] },
      },
      ...road('small-road', ['minor', 'service'], c.road, 1.1, 12),
      ...road('road', ['secondary', 'tertiary'], c.road, 1.8, 9.5),
      ...road('main-road', ['motorway', 'trunk', 'primary'], c.mainRoad, 2.4, 7),
      {
        id: FOG_BELOW,
        type: 'fill-extrusion',
        source: 'map',
        'source-layer': 'building',
        minzoom: 14,
        paint: {
          'fill-extrusion-color': c.building,
          'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['coalesce', ['get', 'render_height'], 4]],
          'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['coalesce', ['get', 'render_min_height'], 0]],
          'fill-extrusion-opacity': 0.92,
        },
      },
      label('river-name', 'waterway', null, 11, { italic: true, color: c.waterText, minzoom: 13, line: true }),
      label('road-name', 'transportation_name', ['match', ['get', 'class'], ['path', 'track'], false, true], 11, { muted: true, minzoom: 13.5, line: true }),
      label('water-name', 'water_name', ['!=', ['get', 'class'], 'ocean'], 11.5, { italic: true, color: c.waterText, minzoom: 11 }),
      label('peak-name', 'mountain_peak', null, 11.5, { italic: true, muted: true, minzoom: 11.5 }),
      label('small-place', 'place', ['match', ['get', 'class'], ['hamlet', 'suburb', 'quarter', 'neighbourhood', 'isolated_dwelling'], true, false], placeSize(10, 12.5), { muted: true, minzoom: 12.5 }),
      label('village', 'place', ['match', ['get', 'class'], ['village', 'island', 'islet'], true, false], placeSize(10.5, 14), { minzoom: 10.5 }),
      label('town', 'place', ['match', ['get', 'class'], ['town', 'city'], true, false], placeSize(12.5, 18), { bold: true }),
    ],
  };
}
