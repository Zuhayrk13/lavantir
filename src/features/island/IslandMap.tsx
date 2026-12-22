import { useEffect, useId, useMemo } from 'react';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';

import type { Spot } from '@/data/types';
import { palette } from '@/ui/theme/tokens';

import { ISLAND, islandArea, type IslandArea } from './islandShape';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Land you still have to discover, and the lines between districts. */
export type IslandColors = { land: string; border: string };

/** The drawing itself, for use inside any <Svg>. `highlight`: this place's colour grows in. */
export function IslandShapes({ area, colors, highlight }: { area: IslandArea; colors: IslandColors; highlight?: string }) {
  // Several islands can be on screen at once, and on the web all of them share one set of ids.
  const id = useId().replace(/\W/g, '');
  return (
    <>
      <Defs>
        <LinearGradient id={`c${id}`} x1="0" y1="0" x2={ISLAND.width} y2={ISLAND.height} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#3ED9C6" />
          <Stop offset="0.55" stopColor={palette.lagoon} />
          <Stop offset="1" stopColor="#2E9E5B" />
        </LinearGradient>
        <ClipPath id={`l${id}`}>
          <Path d={ISLAND.land} />
        </ClipPath>
      </Defs>
      <Path d={ISLAND.land} fill={colors.land} />
      <G clipPath={`url(#l${id})`}>
        {ISLAND.districts.filter((d) => area.complete.has(d.name)).map((d) => (
          <Path key={d.name} d={d.d} fill={`url(#c${id})`} />
        ))}
        {area.circles.filter((c) => !c.offshore).map((c) =>
          c.id === highlight ? (
            <Growing key={c.id} x={c.x} y={c.y} r={c.r} fill={`url(#c${id})`} />
          ) : (
            <Circle key={c.id} cx={c.x} cy={c.y} r={c.r} fill={`url(#c${id})`} />
          ),
        )}
      </G>
      {ISLAND.districts.map((d) => (
        <Path key={d.name} d={d.d} fill="none" stroke={colors.border} strokeWidth={0.8} strokeLinejoin="round" />
      ))}
      {area.circles.filter((c) => c.offshore).map((c) => (
        <Circle key={c.id} cx={c.x} cy={c.y} r={c.r} fill={palette.lagoon} />
      ))}
      {area.circles.filter((c) => c.id === highlight).map((c) => (
        <Pulse key={c.id} x={c.x} y={c.y} />
      ))}
    </>
  );
}

function Growing({ x, y, r, fill }: { x: number; y: number; r: number; fill: string }) {
  const t = useSharedValue(0);
  useEffect(() => t.set(withDelay(350, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }))), [t]);
  const props = useAnimatedProps(() => ({ r: r * t.value }));
  return <AnimatedCircle cx={x} cy={y} fill={fill} animatedProps={props} />;
}

function Pulse({ x, y }: { x: number; y: number }) {
  const t = useSharedValue(0);
  useEffect(() => t.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1)), [t]);
  const props = useAnimatedProps(() => ({ r: 7 + 26 * t.value, opacity: 0.9 * (1 - t.value) }));
  return (
    <>
      <AnimatedCircle cx={x} cy={y} fill="none" stroke={palette.coral} strokeWidth={3} animatedProps={props} />
      <Circle cx={x} cy={y} r={7} fill={palette.coral} stroke={palette.white} strokeWidth={2.5} />
    </>
  );
}

/** Your Mauritius: grey land with everything you discovered in colour. */
export function IslandMap({
  spots,
  discoveredIds,
  width,
  colors,
  highlight,
}: {
  spots: Spot[];
  discoveredIds: Set<string>;
  width: number;
  colors: IslandColors;
  highlight?: string;
}) {
  const area = useMemo(() => islandArea(spots, discoveredIds), [spots, discoveredIds]);
  return (
    <Svg
      width={width}
      height={(width * ISLAND.height) / ISLAND.width}
      viewBox={`0 0 ${ISLAND.width} ${ISLAND.height}`}
      accessibilityRole="image"
      accessibilityLabel={`Map of Mauritius with ${discoveredIds.size} places in colour`}>
      <IslandShapes area={area} colors={colors} highlight={highlight} />
    </Svg>
  );
}
