import { Map as BrowserMap, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { createContext, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { LngLat } from '@/data/types';
import { buildWorldMask } from '@/lib/geo';
import { Text } from '@/ui';

import { buildMapStyle, FOG_BELOW } from './basemap';
import type { CameraMove, MapCanvasProps, MapView } from './mapTypes';

/** The running map, for the markers on it. */
export const BrowserMapContext = createContext<BrowserMap | null>(null);

const WORLD_MASK = buildWorldMask();

/** Below this many pictures a second during the opening flight, the device is too slow for raised mountains. */
const SLOW_FPS = 14;
const MEASURE_MS = 2500;
/** Remembered while the page is open. */
let slowDevice = false;

const toOptions = (move: CameraMove) => ({
  ...(move.centerCoordinate ? { center: move.centerCoordinate } : null),
  ...(move.zoomLevel !== undefined ? { zoom: move.zoomLevel } : null),
  ...(move.pitch !== undefined ? { pitch: move.pitch } : null),
  ...(move.heading !== undefined ? { bearing: move.heading } : null),
});

function move(map: BrowserMap, to: CameraMove) {
  const options = {
    ...toOptions(to),
    ...(to.centerCoordinate ? { padding: { top: 0, right: 0, left: 0, bottom: to.coveredBelow ?? 0 } } : null),
    duration: to.animationDuration ?? 0, essential: true,
  };
  if (to.animationMode === 'easeTo') map.easeTo(options);
  else if (to.animationMode === 'linearTo') map.easeTo({ ...options, easing: (t) => t });
  else map.flyTo(options);

  const target = to.centerCoordinate;
  if (!target) return;
  // The exact height of a mountain often arrives after the camera, which then looks past the place: aim once more.
  const aim = () => {
    const [lng, lat] = target;
    const now = map.getCenter();
    if (map.isMoving() || Math.abs(now.lng - lng) > 0.002 || Math.abs(now.lat - lat) > 0.002) return; // Moved on already.
    const middle = (map.getContainer().clientHeight - (to.coveredBelow ?? 0)) / 2;
    if (Math.abs(map.project([lng, lat]).y - middle) > 24) map.easeTo({ center: [lng, lat], duration: 500 });
  };
  map.once('moveend', () => [100, 900, 2200, 4500].forEach((ms) => setTimeout(() => map.getContainer().isConnected && aim(), ms)));
}

const viewOf = (map: BrowserMap): MapView => ({ zoom: map.getZoom(), center: map.getCenter().toArray() as LngLat });

export function MapCanvas(props: MapCanvasProps) {
  const { ref, preset, start, bounds, minZoom, flat = false, fog, sea, creditBottom = 6, children } = props;
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<BrowserMap | null>(null);
  const [failed, setFailed] = useState(false);
  const [slow, setSlow] = useState(slowDevice);
  const ready = useRef(false);
  /** Where to go once the map has loaded. */
  const pending = useRef<CameraMove | null>(null);
  // The map keeps its listeners for its whole life, so they always look up the latest props.
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  const fogColor = fog?.color;
  const fogOpacity = fog?.opacity;
  const hasFog = !!fog;
  /** Everything but the shape of the fog, which changes many times a second while a place is unlocked. */
  const style = useMemo<StyleSpecification>(() => {
    const base = buildMapStyle(preset, { terrain: !flat && !slow, website: window.location.origin });
    const at = base.layers.findIndex((l) => l.id === FOG_BELOW);
    const layers = [...base.layers];
    const sources = { ...base.sources };
    if (hasFog) {
      sources.fog = { type: 'geojson', data: { type: 'FeatureCollection', features: [] } };
      layers.splice(at, 0, { id: 'fog-fill', type: 'fill', source: 'fog', paint: { 'fill-color': fogColor, 'fill-opacity': fogOpacity } });
    }
    if (sea) {
      sources.mask = { type: 'geojson', data: WORLD_MASK };
      layers.push({ id: 'mask-fill', type: 'fill', source: 'mask', paint: { 'fill-color': sea, 'fill-opacity': ['get', 'o'], 'fill-antialias': false } });
    }
    return { ...base, sources, layers } as StyleSpecification;
  }, [preset, flat, slow, hasFog, fogColor, fogOpacity, sea]);

  const first = useRef({ style, start, bounds, minZoom, flat });
  useEffect(() => {
    const init = first.current;
    let created: BrowserMap;
    try {
      created = new BrowserMap({
        container: box.current!,
        style: init.style,
        ...toOptions(init.start),
        minZoom: init.minZoom,
        maxPitch: init.flat ? 0 : 70,
        maxBounds: init.bounds && [init.bounds.sw, init.bounds.ne],
        renderWorldCopies: false,
        // Sharper than this only costs speed.
        pixelRatio: Math.min(window.devicePixelRatio, 2),
        dragRotate: !init.flat,
        attributionControl: { compact: true },
      });
    } catch {
      // The browser has no WebGL.
      const t = setTimeout(() => setFailed(true));
      return () => clearTimeout(t);
    }
    if (init.flat) created.touchZoomRotate.disableRotation();
    created.on('load', () => {
      ready.current = true;
      if (pending.current) move(created, pending.current);
      else latest.current.onReady?.();
      if (init.flat || slowDevice) return;
      let frames = 0;
      const count = () => void frames++;
      created.on('render', count);
      setTimeout(() => {
        created.off('render', count);
        // A page in the background draws nothing, which says nothing about its speed.
        if (document.hidden || !ready.current || frames >= (SLOW_FPS * MEASURE_MS) / 1000) return;
        slowDevice = true;
        setSlow(true);
      }, MEASURE_MS);
    });
    created.on('move', () => latest.current.onMove?.(viewOf(created)));
    created.on('moveend', () => latest.current.onRest?.(viewOf(created)));
    created.on('click', () => latest.current.onPress?.());
    setMap(created);
    return () => {
      ready.current = false;
      setMap(null);
      created.remove();
    };
  }, []);

  const shown = useRef(style);
  const shape = fog?.shape;
  useEffect(() => {
    if (!map) return;
    const update = () => {
      if (shown.current !== style) {
        shown.current = style;
        // Removing the mountains is the one change the map cannot make while keeping its style.
        if (!style.terrain) map.setTerrain(null);
        // With the current fog inside, so it is never lost if the map starts its style over.
        const sources = shape ? { ...style.sources, fog: { type: 'geojson' as const, data: shape } } : style.sources;
        map.setStyle({ ...style, sources }, { diff: true });
      } else if (shape) (map.getSource('fog') as GeoJSONSource | undefined)?.setData(shape);
    };
    if (map.isStyleLoaded() || map.getSource('fog')) return update();
    map.once('styledata', update);
    return () => void map.off('styledata', update);
  }, [map, style, shape]);

  useImperativeHandle(
    ref,
    () => ({
      setCamera(to) {
        if (map && ready.current) move(map, to);
        else pending.current = to;
      },
    }),
    [map],
  );

  return (
    <View style={StyleSheet.absoluteFill}>
      <div ref={box} style={{ position: 'absolute', inset: 0, ['--credit-bottom' as string]: `${creditBottom}px` }} />
      {map ? <BrowserMapContext.Provider value={map}>{children}</BrowserMapContext.Provider> : null}
      {failed ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', padding: 40 }]}>
          <Text color="textMuted" style={{ textAlign: 'center' }}>
            This browser cannot draw the map. Try another browser, or update this one.
          </Text>
        </View>
      ) : null}
    </View>
  );
}
