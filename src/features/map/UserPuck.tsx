import Mapbox from '@rnmapbox/maps';

import type { LngLat } from '@/data/types';

/** Where you are. The phone's map follows the GPS by itself. */
export function UserPuck(_: { coordinate: LngLat | null }) {
  return <Mapbox.LocationPuck puckBearingEnabled pulsing={{ isEnabled: true }} />;
}
