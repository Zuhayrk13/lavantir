import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

const COLORS = ['#0FB5AE', '#FF6F59', '#F2A541', '#FFFFFF', '#6C5CE7', '#1F5C46', '#F4E7D3'];
const COUNT = 46;

function rand(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function Piece({ i, width, height }: { i: number; width: number; height: number }) {
  const t = useSharedValue(0);
  const startX = width / 2 + (rand(i) - 0.5) * 60;
  const endX = rand(i + 1) * width;
  const peak = height * (0.12 + rand(i + 2) * 0.2);
  const spin = (rand(i + 3) - 0.5) * 1440;
  const size = 6 + rand(i + 4) * 6;
  const delay = rand(i + 5) * 220;
  const duration = 1800 + rand(i + 6) * 900;

  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration, easing: Easing.out(Easing.quad) }));
  }, [t, delay, duration]);

  const style = useAnimatedStyle(() => {
    const p = t.value;
    // Shoot up from the middle, then fall with a little drift.
    const y = height * 0.42 - Math.sin(Math.min(p * 2, 1) * Math.PI * 0.5) * (height * 0.42 - peak) + Math.max(0, p - 0.5) * 2 * height * 0.6;
    return {
      opacity: p < 0.85 ? 1 : (1 - p) / 0.15,
      transform: [{ translateX: startX + (endX - startX) * p }, { translateY: y }, { rotate: `${spin * p}deg` }],
    };
  });

  return (
    <Animated.View
      style={[
        styles.piece,
        { width: size, height: size * (i % 3 === 0 ? 1 : 0.45), backgroundColor: COLORS[i % COLORS.length], borderRadius: i % 4 === 0 ? size : 1 },
        style,
      ]}
    />
  );
}

/** A one-shot burst of confetti over the whole screen. Remount (change `key`) to fire again. */
export function Confetti() {
  const { width, height } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: COUNT }, (_, i) => (
        <Piece key={i} i={i} width={width} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ piece: { position: 'absolute', left: 0, top: 0 } });
