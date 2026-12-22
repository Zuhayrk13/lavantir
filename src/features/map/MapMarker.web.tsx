import { Marker } from 'maplibre-gl';
import { useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { BrowserMapContext } from './MapCanvas.web';
import type { MapMarkerProps } from './mapTypes';

/** Any view, fixed to a place on the map. */
export function MapMarker({ coordinate, anchor = 'center', selected = false, passive = false, children }: MapMarkerProps) {
  const map = useContext(BrowserMapContext);
  const [lng, lat] = coordinate;
  // A pin never fades when a hill is in front of it.
  const [marker] = useState(() =>
    new Marker({ element: document.createElement('div'), anchor, opacityWhenCovered: '1' }).setLngLat([lng, lat]),
  );

  useEffect(() => {
    if (!map) return;
    marker.addTo(map);
    // A tap on a pin is not also a tap on the map behind it, which would close the place again.
    const stop = (e: Event) => e.stopPropagation();
    const element = marker.getElement();
    element.addEventListener('click', stop);
    return () => {
      element.removeEventListener('click', stop);
      marker.remove();
    };
  }, [map, marker]);
  useEffect(() => void marker.setLngLat([lng, lat]), [marker, lng, lat]);
  useEffect(() => {
    const style = marker.getElement().style;
    style.width = 'max-content';
    style.zIndex = selected ? '2' : passive ? '1' : '0';
    style.pointerEvents = passive ? 'none' : 'auto';
  }, [marker, selected, passive]);

  return createPortal(children, marker.getElement());
}
