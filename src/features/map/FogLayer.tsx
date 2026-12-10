import Mapbox from '@rnmapbox/maps';
import { useMemo } from 'react';

import { buildFogPolygon, buildWorldMask, withGrowing, type Area, type FogHole } from '@/lib/geo';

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
  revealed,
  growing,
  color,
  opacity,
}: {
  /** Everything already uncovered. */
  revealed: Area | null;
  /** The circle of the place being unlocked right now. */
  growing: FogHole | null;
  color: string;
  opacity: number;
}) {
  const shape = useMemo(() => buildFogPolygon(withGrowing(revealed, growing)), [revealed, growing]);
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
