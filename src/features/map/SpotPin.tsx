import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import type { Spot } from '@/data/types';
import { CATEGORY_ICONS, palette } from '@/ui';

const SIZE = 40;

export function SpotPin({
  spot,
  discovered,
  selected,
  onPress,
}: {
  spot: Spot;
  discovered: boolean;
  selected: boolean;
  onPress(): void;
}) {
  const scale = useSharedValue(0);
  const glow = useSharedValue(0);

  useEffect(() => {
    scale.value = withSpring(selected ? 1.25 : 1, { damping: 12, stiffness: 180 });
  }, [selected, scale]);

  useEffect(() => {
    glow.value = discovered ? withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1) : 0;
  }, [discovered, glow]);

  const body = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const halo = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - glow.value),
    transform: [{ scale: 1 + glow.value * 0.9 }],
  }));

  const color = discovered ? spot.gradient[0] : palette.n400;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={`${spot.name}${discovered ? ', discovered' : ''}`}>
      <Animated.View style={[styles.wrap, body]}>
        {discovered ? <Animated.View style={[styles.halo, { backgroundColor: color }, halo]} /> : null}
        <View style={[styles.pin, { backgroundColor: color, borderColor: selected ? palette.white : 'rgba(255,255,255,0.85)' }]}>
          <Ionicons name={discovered ? CATEGORY_ICONS[spot.category] : 'lock-closed'} size={18} color={palette.white} />
        </View>
        <View style={[styles.tail, { borderTopColor: color }]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', width: SIZE * 2, height: SIZE * 1.6, justifyContent: 'flex-start', paddingTop: SIZE * 0.1 },
  halo: { position: 'absolute', top: SIZE * 0.1, width: SIZE, height: SIZE, borderRadius: SIZE / 2 },
  pin: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  tail: {
    width: 0,
    height: 0,
    marginTop: -2,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
});
