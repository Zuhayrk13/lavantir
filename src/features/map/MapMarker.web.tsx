import Mapbox from '@rnmapbox/maps';
import type { Marker } from 'mapbox-gl';
import { useEffect, useRef, type ComponentProps, type ComponentType, type Ref } from 'react';

type Props = ComponentProps<typeof Mapbox.MarkerView>;

// The library's types describe the phone version, where the ref is a different object.
const MarkerView = Mapbox.MarkerView as unknown as ComponentType<Props & { ref: Ref<Marker> }>;

/** Makes markers in the browser map behave like on the phone. */
export function MapMarker(props: Props) {
  const ref = useRef<Marker>(null);
  const passive = props.pointerEvents === 'none';

  useEffect(() => {
    const marker = ref.current;
    if (!marker) return;
    // Pins never fade when a hill is in front of them.
    marker.setOccludedOpacity(1);
    // A tap on a pin is not also a tap on the map behind it, which would close the place again.
    const stop = (e: Event) => e.stopPropagation();
    const element = marker.getElement();
    element.addEventListener('click', stop);
    return () => element.removeEventListener('click', stop);
  }, []);
  useEffect(() => {
    const style = ref.current?.getElement().style;
    if (!style) return;
    style.zIndex = props.isSelected ? '2' : passive ? '1' : '0';
    style.pointerEvents = passive ? 'none' : 'auto';
  }, [props.isSelected, passive]);

  return <MarkerView {...props} ref={ref} />;
}
