import Ionicons from '@expo/vector-icons/Ionicons';
import { useId } from 'react';
import Svg, { Circle, Defs, G, Path, Text as SvgText, TextPath } from 'react-native-svg';

import type { Spot, SpotCategory } from '@/data/types';
import { CATEGORY_SINGULAR } from '@/lib/categories';
import { CATEGORY_ICONS } from '@/ui/GradientImage';
import { fonts } from '@/ui/theme/tokens';

/** Dark enough to read on paper. */
const INK: Record<SpotCategory, string> = {
  waterfall: '#14708F',
  beach: '#B0620B',
  viewpoint: '#C2432F',
  hike: '#1F5C46',
  nature: '#3C7A2E',
  heritage: '#8A4429',
};
/** Passport paper: the same in dark mode, like the real thing. */
export const PAPER = '#F6EDDD';
export const PAPER_TEXT = '#3B3226';

/** Outline with `bumps` waves around a circle (0: a plain circle), so each type has its own shape. */
function outline(bumps: number, depth: number): string {
  const steps = 180;
  const pts = Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * 2 * Math.PI;
    const r = 94 - depth + (bumps ? depth * Math.cos(bumps * a) : depth);
    return `${(100 + r * Math.sin(a)).toFixed(1)} ${(100 - r * Math.cos(a)).toFixed(1)}`;
  });
  return `M${pts.join('L')}Z`;
}
const SHAPE: Record<SpotCategory, string> = {
  waterfall: outline(0, 0),
  beach: outline(22, 2.5),
  viewpoint: outline(12, 3),
  hike: outline(6, 3.5),
  nature: outline(8, 3.5),
  heritage: outline(4, 4),
};

export function stampDate(iso: string): string {
  // Dates are shown as they were in Mauritius (UTC+4), wherever the phone is now.
  const d = new Date(Date.parse(iso) + 4 * 3_600_000);
  const month = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getUTCMonth()];
  return `${String(d.getUTCDate()).padStart(2, '0')} ${month} ${d.getUTCFullYear()}`;
}

/** Real stamps are never quite straight: a small tilt that stays the same for each place. */
export function stampTilt(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return (Math.abs(h) % 25) - 12;
}

/** The stamp on a 200 × 200 canvas, for use inside any <Svg>. */
export function StampShapes({ spot, date, ink = INK[spot.category] }: { spot: Pick<Spot, 'id' | 'category' | 'region'>; date: string; ink?: string }) {
  const id = useId().replace(/\W/g, '');
  return (
    <G>
      <Defs>
        <Path id={`t${id}`} d="M 30 100 A 70 70 0 0 1 170 100" />
        <Path id={`b${id}`} d="M 21 100 A 79 79 0 0 0 179 100" />
      </Defs>
      <Path d={SHAPE[spot.category]} fill="none" stroke={ink} strokeWidth={4} />
      <Circle cx={100} cy={100} r={59} fill="none" stroke={ink} strokeWidth={1.5} />
      <SvgText fill={ink} fontFamily={fonts.bold} fontSize={13} letterSpacing={1.5} textAnchor="middle">
        <TextPath href={`#t${id}`} startOffset="50%">
          {spot.region.toUpperCase()}
        </TextPath>
      </SvgText>
      <SvgText fill={ink} fontFamily={fonts.bold} fontSize={11} letterSpacing={2} textAnchor="middle">
        <TextPath href={`#b${id}`} startOffset="50%">
          {`${CATEGORY_SINGULAR[spot.category].toUpperCase()} · MORIS`}
        </TextPath>
      </SvgText>
      {/* The icon font, drawn as text so it is part of shared pictures too. */}
      <SvgText x={100} y={103} fill={ink} fontFamily="ionicons" fontSize={46} textAnchor="middle">
        {String.fromCodePoint(Ionicons.glyphMap[CATEGORY_ICONS[spot.category]] as number)}
      </SvgText>
      <SvgText x={100} y={130} fill={ink} fontFamily={fonts.bold} fontSize={13.5} letterSpacing={0.5} textAnchor="middle">
        {stampDate(date)}
      </SvgText>
    </G>
  );
}

export function Stamp({ spot, date, size, tilted = true }: { spot: Pick<Spot, 'id' | 'category' | 'region'>; date: string; size: number; tilted?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" style={tilted ? { transform: [{ rotate: `${stampTilt(spot.id)}deg` }] } : undefined}>
      <StampShapes spot={spot} date={date} />
    </Svg>
  );
}
