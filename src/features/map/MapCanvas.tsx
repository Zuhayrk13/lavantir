import { Camera, GeoJSONSource, Layer, Map, type CameraRef, type ViewStateChangeEvent } from '@maplibre/maplibre-react-native';
import { useCallback, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, type NativeSyntheticEvent } from 'react-native';

import type { LngLat } from '@/data/types';
import { buildWorldMask } from '@/lib/geo';

import { buildMapStyle, FOG_BELOW } from './basemap';
import type { CameraMove, MapCanvasProps, MapView } from './mapTypes';

const WORLD_MASK = buildWorldMask();
/** The phone's map cannot tilt further than this. */
const MAX_PITCH = 60;
const EASING = { flyTo: 'fly', easeTo: 'ease', linearTo: 'linear' } as const;

const toStop = (move: CameraMove) => ({
  ...(move.centerCoordinate
    ? { center: move.centerCoordinate, padding: { top: 0, right: 0, left: 0, bottom: move.coveredBelow ?? 0 } }
    : null),
  ...(move.zoomLevel !== undefined ? { zoom: move.zoomLevel } : null),
  ...(move.pitch !== undefined ? { pitch: Math.min(MAX_PITCH, move.pitch) } : null),
  ...(move.heading !== undefined ? { bearing: move.heading } : null),
});

const toView = (e: NativeSyntheticEvent<ViewStateChangeEvent>): MapView => ({
  zoom: e.nativeEvent.zoom,
  center: e.nativeEvent.center as LngLat,
});

export function MapCanvas({
  ref,
  preset,
  start,
  bounds,
  minZoom,
  flat = false,
  fog,
  sea,
  creditBottom = 6,
  onReady,
  onMove,
  onRest,
  onPress,
  children,
}: MapCanvasProps) {
  const camera = useRef<CameraRef>(null);
  const ready = useRef(false);
  /** Where to go once the map has loaded. */
  const pending = useRef<CameraMove | null>(null);
  const mapStyle = useMemo(() => buildMapStyle(preset, { terrain: false }), [preset]);

  const go = useCallback((move: CameraMove) => {
    if (!ready.current) {
      pending.current = move;
      return;
    }
    // Fails only when the map is just being closed.
    void camera.current
      ?.setStop({ ...toStop(move), duration: move.animationDuration ?? 0, easing: EASING[move.animationMode ?? 'flyTo'] })
      .catch(() => {});
  }, []);
  useImperativeHandle(ref, () => ({ setCamera: go }), [go]);

  return (
    <Map
      style={StyleSheet.absoluteFill}
      mapStyle={mapStyle}
      logo={false}
      compass={false}
      scaleBar={false}
      attributionPosition={{ bottom: creditBottom, left: 12 }}
      touchPitch={!flat}
      touchRotate={!flat}
      onDidFinishLoadingMap={() => {
        // Also called when the lighting changes; only the first time is the map new.
        if (ready.current) return;
        ready.current = true;
        if (pending.current) go(pending.current);
        else onReady?.();
      }}
      onRegionIsChanging={onMove && ((e) => onMove(toView(e)))}
      onRegionDidChange={(e) => {
        onMove?.(toView(e));
        onRest?.(toView(e));
      }}
      onPress={onPress}>
      <Camera
        ref={camera}
        initialViewState={toStop(start) as { center: LngLat }}
        minZoom={minZoom}
        maxBounds={bounds && [...bounds.sw, ...bounds.ne]}
      />
      {fog ? (
        <GeoJSONSource id="fog" data={fog.shape}>
          <Layer id="fog-fill" type="fill" beforeId={FOG_BELOW} paint={{ 'fill-color': fog.color, 'fill-opacity': fog.opacity }} />
        </GeoJSONSource>
      ) : null}
      {sea ? (
        <GeoJSONSource id="world-mask" data={WORLD_MASK}>
          <Layer id="world-mask-fill" type="fill" paint={{ 'fill-color': sea, 'fill-opacity': ['get', 'o'], 'fill-antialias': false }} />
        </GeoJSONSource>
      ) : null}
      {children}
    </Map>
  );
}
