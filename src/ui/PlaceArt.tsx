import { memo, useId, type ReactNode } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { SpotCategory } from '@/data/types';

/** A few skies per kind of place, from the top down to the horizon. */
const SKIES: Record<SpotCategory, [string, string][]> = {
  waterfall: [['#2F8F9D', '#BFE6D8'], ['#3E7CA6', '#CFE8E2'], ['#2B7A78', '#DDF0D8']],
  beach: [['#2A9FC4', '#D6F1EE'], ['#4AA3D1', '#FBE9CF'], ['#F0936B', '#FBE0B8']],
  viewpoint: [['#E8795A', '#FBE3B4'], ['#5B74B8', '#F6CFB8'], ['#3C8DBC', '#F3EBD0']],
  hike: [['#4C8DB8', '#E9F1DA'], ['#D98A5F', '#F9E6BF'], ['#3A7E8F', '#D5ECDD']],
  nature: [['#4F9C8F', '#E8F3CF'], ['#3F8C6B', '#F1EDC2'], ['#5AA0B8', '#E3F2D8']],
  heritage: [['#D98B62', '#FBE8C8'], ['#6D8FB5', '#F7E3CC'], ['#B9785E', '#F9E2BF']],
};

function seeded(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Skylines of real Mauritian mountains: Le Morne, Pieter Both with its boulder, Le Pouce, Trois Mamelles, Lion Mountain. */
const RIDGES = [
  'M-20 70 L8 58 L20 36 L31 33 L52 32 L62 38 L70 54 L92 62 L125 70 V110 H-20 Z',
  'M-20 70 L15 60 L34 46 L45 26 L47 23 L49 26 L58 44 L78 56 L125 68 V110 H-20 Z',
  'M-20 68 L18 56 L36 50 L44 34 L49 30 L52 36 L54 48 L76 52 L125 66 V110 H-20 Z',
  'M-20 70 L10 60 L22 40 L30 52 L42 34 L51 50 L63 37 L74 56 L125 68 V110 H-20 Z',
  'M-20 70 L6 62 L24 44 L38 41 L50 47 L66 34 L76 38 L88 56 L125 68 V110 H-20 Z',
];

function Tree({ x, y, s, color }: { x: number; y: number; s: number; color: string }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Rect x={-0.8} y={-6} width={1.6} height={7} fill="#4B3B2C" />
      <Circle cx={0} cy={-10} r={6} fill={color} />
      <Circle cx={-4} cy={-7.5} r={4.4} fill={color} />
      <Circle cx={4.2} cy={-7.8} r={4.6} fill={color} />
    </G>
  );
}

function Palm({ x, y, s, lean }: { x: number; y: number; s: number; lean: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s * lean} ${s})`}>
      <Path d="M0 0 C1 -12 4 -20 9 -27" stroke="#6B4E37" strokeWidth={2} fill="none" strokeLinecap="round" />
      {[-165, -130, -88, -45, -8, 24].map((a) => (
        <Path key={a} d="M0 0 Q8 -4.5 16 2 Q8 0 0 0 Z" fill="#1F6B4F" transform={`translate(9 -27) rotate(${a + 20})`} />
      ))}
    </G>
  );
}

const SCENES: Record<SpotCategory, (r: () => number) => ReactNode> = {
  waterfall: (r) => {
    const x = 42 + r() * 16;
    const w = 6 + r() * 5;
    return (
      <>
        <Path d={`M-20 46 L${x - 14} 40 L${x - w / 2} 42 L${x - w / 2 - 1} 82 L-20 86 Z`} fill="#2D6B4B" />
        <Path d={`M120 44 L${x + 16} 38 L${x + w / 2} 42 L${x + w / 2 + 1} 82 L120 86 Z`} fill="#245A40" />
        <Path d={`M-20 60 L${x - 20} 54 L${x - w / 2 - 1} 70 L${x - w / 2 - 1} 84 L-20 88 Z`} fill="#1D4A35" opacity={0.7} />
        <Path d={`M${x - w / 2} 41 Q${x} 39 ${x + w / 2} 41 L${x + w / 2 + 1.5} 84 H${x - w / 2 - 1.5} Z`} fill="#F4FBFA" />
        <Path d={`M${x - w / 6} 44 V82 M${x + w / 5} 43 V80`} stroke="#BFE3E3" strokeWidth={0.9} />
        <Rect x={-20} y={82} width={140} height={30} fill="#2C8C93" />
        <Ellipse cx={x} cy={84} rx={w + 6} ry={3} fill="#E6F6F4" opacity={0.85} />
        <Path d={`M${x - 26} 91 h16 M${x + 12} 93 h20 M${x - 6} 97 h14`} stroke="#8FD0CF" strokeWidth={0.9} strokeLinecap="round" />
      </>
    );
  },
  beach: (r) => {
    const flip = r() > 0.5;
    return (
      <G transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
        <Rect x={-20} y={60} width={140} height={50} fill="#1E8FA8" />
        <Path d="M-20 68 Q30 64 120 70 V110 H-20 Z" fill="#33B5BD" />
        <Path d="M-20 80 Q40 70 120 82 V110 H-20 Z" fill="#7FD8CF" />
        <Path d="M-20 92 Q34 78 120 98 V110 H-20 Z" fill="#F7F3E6" />
        <Path d="M-20 95 Q34 81 120 101 V112 H-20 Z" fill="#F2DDB0" />
        <Path d="M20 64.5 h14 M52 67 h10 M76 63 h16" stroke="#EAF8F6" strokeWidth={0.7} strokeLinecap="round" opacity={0.8} />
        <Palm x={12 + r() * 10} y={93} s={1.15 + r() * 0.35} lean={1} />
      </G>
    );
  },
  viewpoint: () => (
    <>
      <Path d="M-20 74 Q10 60 36 70 T84 66 T120 72 V110 H-20 Z" fill="#4E8E74" />
      <Path d="M-20 84 Q20 70 52 82 T120 78 V110 H-20 Z" fill="#347459" />
      <Path d="M-20 96 L22 88 L38 90 L42 98 L120 104 V112 H-20 Z" fill="#1C4B3A" />
      <Path d="M12 89.5 v-6 M20 88 v-6 M28 88.5 v-6 M10 84.5 L30 83.5" stroke="#E9DCC0" strokeWidth={1.1} strokeLinecap="round" />
    </>
  ),
  hike: (r) => (
    <>
      <Path d="M-20 78 Q26 64 60 76 T120 72 V110 H-20 Z" fill="#4C8A5E" />
      <Path d="M-20 90 Q30 76 70 88 T120 86 V110 H-20 Z" fill="#2F6B4A" />
      <Path d="M30 108 C44 100 66 100 58 93 C50 87 40 88 47 82 C53 77 52 72 50 66" stroke="#F3E3BE" strokeWidth={1.7} strokeDasharray="3 2.4" strokeLinecap="round" fill="none" />
      <Tree x={12 + r() * 8} y={96} s={0.85} color="#1F5A3F" />
      <Tree x={80 + r() * 10} y={97} s={1} color="#235F44" />
    </>
  ),
  nature: (r) => (
    <>
      <Path d="M-20 74 Q26 66 60 72 T120 70 V110 H-20 Z" fill="#6DAA6A" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Tree key={i} x={4 + i * 18 + r() * 6} y={82 + r() * 4} s={0.95 + r() * 0.35} color={i % 2 ? '#3D8557' : '#4E9A5F'} />
      ))}
      <Path d="M-20 86 Q40 78 120 88 V110 H-20 Z" fill="#2F7049" />
      {[0, 1, 2, 3].map((i) => (
        <Tree key={i} x={10 + i * 27 + r() * 8} y={99 + r() * 3} s={1.35 + r() * 0.4} color={i % 2 ? '#1F5B40' : '#286A4A'} />
      ))}
    </>
  ),
  heritage: (r) => (
    <>
      <Path d="M-20 78 Q30 70 120 78 V110 H-20 Z" fill="#6E9A62" />
      <G transform="translate(50 86)">
        <Rect x={-27} y={-17} width={54} height={19} fill="#F7EFE0" />
        <Path d="M-32 -16 L-20 -28 H20 L32 -16 Z" fill="#9A4B3A" />
        <Path d="M-8 -28 L0 -35 L8 -28 Z" fill="#83402F" />
        {[-23, -14, -5, 4, 13, 22].map((x) => (
          <Rect key={x} x={x - 0.7} y={-17} width={1.8} height={19} fill="#D9C7A8" />
        ))}
        {[-19, -10, 8, 17].map((x) => (
          <Rect key={x} x={x} y={-12} width={3.6} height={8} fill="#5E8C93" />
        ))}
        <Rect x={-1.6} y={-12} width={4.4} height={14} fill="#6B4433" />
      </G>
      <Path d="M-20 90 Q40 84 120 92 V110 H-20 Z" fill="#3F7A50" />
      <Palm x={r() > 0.5 ? 10 : 84} y={95} s={1.15} lean={r() > 0.5 ? 1 : -1} />
    </>
  ),
};

/** A drawn picture for places without a photo. The same place always looks the same. */
export const PlaceArt = memo(function PlaceArt({ id, category }: { id: string; category: SpotCategory }) {
  const key = useId().replace(/\W/g, '');
  const random = seeded(id);
  const [top, bottom] = SKIES[category][Math.floor(random() * 3)];
  const ridge = RIDGES[Math.floor(random() * RIDGES.length)];
  const boulder = ridge === RIDGES[1];
  const sun = { x: 16 + random() * 68, y: 12 + random() * 14 };
  const shift = random() * 24 - 12;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id={`s${key}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="0.72" stopColor={bottom} />
        </LinearGradient>
      </Defs>
      <Rect x={-60} y={-60} width={220} height={220} fill={`url(#s${key})`} />
      <Circle cx={sun.x} cy={sun.y} r={10.5} fill="#FFF6DC" opacity={0.3} />
      <Circle cx={sun.x} cy={sun.y} r={6.5} fill="#FFF6DC" opacity={0.9} />
      <G transform={`translate(${shift} ${category === 'beach' ? -4 : 0})`}>
        <Path d={ridge} fill={top} opacity={0.42} />
        {boulder ? <Circle cx={47} cy={20.6} r={2.6} fill={top} opacity={0.5} /> : null}
      </G>
      <Path d={`M-60 ${72 + shift / 6} Q20 60 60 68 T160 66 V160 H-60 Z`} fill={top} opacity={category === 'beach' ? 0 : 0.35} />
      {SCENES[category](random)}
      <Rect x={-60} y={104} width={220} height={60} fill="#1C4B3A" opacity={category === 'beach' ? 0 : 1} />
    </Svg>
  );
});
