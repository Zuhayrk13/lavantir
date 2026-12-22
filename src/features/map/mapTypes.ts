import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type { ReactNode, Ref } from 'react';

import type { LngLat } from '@/data/types';

import type { LightPreset } from './mapStyles';

export type CameraMove = {
  centerCoordinate?: LngLat;
  zoomLevel?: number;
  pitch?: number;
  heading?: number;
  /** Height at the bottom covered by a card: the centre is placed in the part above it. */
  coveredBelow?: number;
  animationDuration?: number;
  /** flyTo: zooms out and in again on the way. easeTo: straight there. linearTo: at a constant speed. */
  animationMode?: 'flyTo' | 'easeTo' | 'linearTo';
};

export type MapHandle = { setCamera(move: CameraMove): void };

export type MapView = { zoom: number; center: LngLat };

/** The one map component of the app. MapCanvas.tsx draws it on phones, MapCanvas.web.tsx in browsers. */
export type MapCanvasProps = {
  ref?: Ref<MapHandle>;
  preset: LightPreset;
  /** Where the camera starts. */
  start: CameraMove;
  bounds?: { sw: LngLat; ne: LngLat };
  minZoom?: number;
  /** Seen straight from above, north up. For choosing a spot. */
  flat?: boolean;
  /** Tint over everything not discovered yet. */
  fog?: { shape: Feature<MultiPolygon>; color: string; opacity: number };
  /** Covers the world outside Mauritius with this colour. */
  sea?: string;
  /** Space to keep free at the bottom for the map's credits. */
  creditBottom?: number;
  /** The map has loaded, and nobody has asked the camera to go anywhere yet. */
  onReady?(): void;
  onMove?(view: MapView): void;
  /** The camera has come to rest. */
  onRest?(view: MapView): void;
  /** A tap on the map itself, not on a pin. */
  onPress?(): void;
  children?: ReactNode;
};

export type MapMarkerProps = {
  coordinate: LngLat;
  /** The part of the marker that touches the place. */
  anchor?: 'center' | 'top' | 'bottom';
  /** Drawn above the other markers. */
  selected?: boolean;
  /** Never catches taps. */
  passive?: boolean;
  children: React.ReactElement;
};

export type Mask = FeatureCollection<Polygon, { o: number }>;
