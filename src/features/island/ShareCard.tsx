import { forwardRef, useMemo } from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import type { Spot } from '@/data/types';
import { fonts, palette } from '@/ui/theme/tokens';

import { IslandShapes } from './IslandMap';
import { ISLAND, islandArea, wrapName } from './islandShape';
import { PAPER, StampShapes, stampTilt } from './Stamp';

/** 4:5, the tallest shape Instagram shows in full. */
export const CARD = { width: 360, height: 450 };

/** The picture people share: their island, and the stamp of the place they just discovered. */
export const ShareCard = forwardRef<
  Svg,
  { width: number; spots: Spot[]; discoveredIds: Set<string>; name: string; stamp?: { spot: Spot; date: string } }
>(function ShareCard({ width, spots, discoveredIds, name, stamp }, ref) {
  const area = useMemo(() => islandArea(spots, discoveredIds), [spots, discoveredIds]);
  const found = area.circles.length;
  const lines = wrapName(stamp ? stamp.spot.name : `${name}’s Mauritius`, 16);
  const size = Math.max(...lines.map((l) => l.length)) > 19 ? 25 : 32;
  const top = 58 + lines.length * (size + 4);
  const islandScale = (CARD.height - top - 48) / ISLAND.height;
  // Next to a stamp the island moves right; on its own it sits in the middle.
  const left = stamp ? CARD.width - islandScale * ISLAND.width - 16 : (CARD.width - islandScale * ISLAND.width) / 2;
  return (
    <Svg ref={ref} width={width} height={(width * CARD.height) / CARD.width} viewBox={`0 0 ${CARD.width} ${CARD.height}`}>
      <Defs>
        <LinearGradient id="cardBg" x1="0" y1="0" x2="0.6" y2="1">
          <Stop offset="0" stopColor="#0B6B68" />
          <Stop offset="1" stopColor="#052322" />
        </LinearGradient>
      </Defs>
      <Rect width={CARD.width} height={CARD.height} fill="url(#cardBg)" />
      <G transform={`translate(${left} ${top}) scale(${islandScale})`}>
        <IslandShapes area={area} colors={{ land: 'rgba(255,255,255,0.13)', border: 'rgba(255,255,255,0.22)' }} />
      </G>
      <SvgText x={24} y={38} fill="rgba(255,255,255,0.75)" fontFamily={fonts.bold} fontSize={11} letterSpacing={2}>
        {stamp ? 'I DISCOVERED' : 'ONE PLACE AT A TIME'}
      </SvgText>
      {lines.map((line, i) => (
        <SvgText key={line} x={24} y={44 + (i + 1) * (size + 4) - 6} fill={palette.white} fontFamily={fonts.display} fontSize={size}>
          {line}
        </SvgText>
      ))}
      {stamp ? (
        <G transform={`translate(18 ${CARD.height - 176}) rotate(${stampTilt(stamp.spot.id)} 60 60) scale(0.6)`}>
          <Circle cx={100} cy={100} r={104} fill={PAPER} />
          <StampShapes spot={stamp.spot} date={stamp.date} />
        </G>
      ) : null}
      <SvgText x={24} y={CARD.height - 22} fill={palette.white} fontFamily={fonts.bold} fontSize={13}>
        {`${found} of ${spots.length} places`}
      </SvgText>
      <SvgText x={CARD.width - 24} y={CARD.height - 22} fill="rgba(255,255,255,0.85)" fontFamily={fonts.display} fontSize={17} textAnchor="end">
        Laventir
      </SvgText>
    </Svg>
  );
});
