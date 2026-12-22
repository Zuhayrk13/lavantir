import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/** The welcome picture: Le Morne above its lagoon, early in the morning. */
export function HeroArt() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="heroSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1C5F7A" />
          <Stop offset="0.55" stopColor="#E9A27C" />
          <Stop offset="1" stopColor="#FBE0B6" />
        </LinearGradient>
        <LinearGradient id="heroSea" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E8B48E" />
          <Stop offset="0.12" stopColor="#3FA7AE" />
          <Stop offset="0.5" stopColor="#1B7F87" />
          <Stop offset="1" stopColor="#0A4A4C" />
        </LinearGradient>
        <LinearGradient id="heroRock" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5B4A5C" />
          <Stop offset="1" stopColor="#27564D" />
        </LinearGradient>
      </Defs>
      <Rect x={-400} y={-100} width={1200} height={500} fill="url(#heroSky)" />
      <Circle cx={92} cy={318} r={58} fill="#FFF1D0" opacity={0.25} />
      <Circle cx={92} cy={318} r={34} fill="#FFF1D0" opacity={0.95} />
      <G fill="#FFFFFF" opacity={0.35}>
        <Path d="M20 250 q26 -14 52 0 q24 -10 44 2 H14 Z" />
        <Path d="M250 214 q30 -18 60 -2 q26 -10 50 6 H236 Z" />
      </G>
      <Path d="M-400 372 L-60 360 L20 342 L70 350 L120 336 L190 356 L800 380 V400 H-400 Z" fill="#8A6F7E" opacity={0.55} />
      <Path d="M120 384 L168 352 L190 286 L206 268 L232 262 L300 258 L326 270 L340 304 L372 340 L450 366 L800 384 V402 H120 Z" fill="url(#heroRock)" />
      <Path d="M206 268 L214 330 L196 372 M262 261 L268 320 L254 366 M326 270 L316 322 L330 362" stroke="#1D3B38" strokeWidth={3} fill="none" opacity={0.35} />
      <Rect x={-400} y={384} width={1200} height={600} fill="url(#heroSea)" />
      <Path d="M-400 398 Q120 386 800 402 V412 Q200 400 -400 412 Z" fill="#F7EBD2" opacity={0.75} />
      <G stroke="#D9F3EF" strokeLinecap="round" strokeWidth={2.2} opacity={0.5}>
        <Path d="M40 430 h60 M150 446 h90 M286 432 h56 M70 474 h44 M210 488 h74 M330 470 h50 M20 520 h70 M170 536 h50" />
      </G>
      <Path d="M-400 610 Q60 556 420 640 T800 620 V1000 H-400 Z" fill="#0C5553" />
      <Path d="M-400 680 Q120 610 800 700 V1000 H-400 Z" fill="#083B3A" />
    </Svg>
  );
}
