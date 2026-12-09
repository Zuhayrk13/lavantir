import Mapbox from '@rnmapbox/maps';
import { useMemo } from 'react';

import type { LngLat } from '@/data/types';
import { buildFogPolygon } from '@/lib/geo';
import { useTheme } from '@/ui';

export function FogLayer({ holes }: { holes: { center: LngLat; radiusM: number }[] }) {
  const theme = useTheme();
  const shape = useMemo(() => buildFogPolygon(holes), [holes]);
  return (
    <Mapbox.ShapeSource id="fog" shape={shape}>
      <Mapbox.FillLayer id="fog-fill" style={{ fillColor: theme.colors.fog, fillOpacity: 0.82, fillAntialias: true }} />
    </Mapbox.ShapeSource>
  );
}
