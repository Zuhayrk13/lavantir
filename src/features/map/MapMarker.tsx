import { Marker } from '@maplibre/maplibre-react-native';

import type { MapMarkerProps } from './mapTypes';

/** Any view, fixed to a place on the map. */
export function MapMarker({ coordinate, anchor = 'center', selected = false, passive = false, children }: MapMarkerProps) {
  return (
    <Marker
      lngLat={coordinate}
      anchor={anchor}
      selected={selected}
      pointerEvents={passive ? 'none' : 'box-none'}
      style={{ zIndex: selected ? 2 : passive ? 1 : 0 }}>
      {children}
    </Marker>
  );
}
