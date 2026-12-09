import Mapbox from '@rnmapbox/maps';
import { useMemo } from 'react';

import type { LngLat } from '@/data/types';
import { buildFogPolygon, buildWorldMask } from '@/lib/geo';

const WORLD_MASK = buildWorldMask();

/** Sea-coloured cover over everything outside Mauritius, fading in at the edge. Drawn above all map layers. */
export function WorldMask({ color }: { color: string }) {
  return (
    <Mapbox.ShapeSource id="world-mask" shape={WORLD_MASK}>
      <Mapbox.FillLayer
        id="world-mask-fill"
        slot="top"
        style={{ fillColor: color, fillOpacity: ['get', 'o'], fillAntialias: false }}
      />
    </Mapbox.ShapeSource>
  );
}

/**
 * A soft tint over areas you have not discovered yet. It sits in the map's middle slot,
 * under labels and 3D buildings, so the map stays fully readable, just muted.
 */
export function FogLayer({
  holes,
  color,
  opacity,
}: {
  holes: { center: LngLat; radiusM: number }[];
  color: string;
  opacity: number;
}) {
  const shape = useMemo(() => buildFogPolygon(holes), [holes]);
  return (
    <Mapbox.ShapeSource id="fog" shape={shape}>
      <Mapbox.FillLayer
        id="fog-fill"
        slot="middle"
        style={{ fillColor: color, fillOpacity: opacity, fillAntialias: true }}
      />
    </Mapbox.ShapeSource>
  );
}
