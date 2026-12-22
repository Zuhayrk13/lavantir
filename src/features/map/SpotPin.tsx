import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import type { Spot } from '@/data/types';
import { CATEGORY_ICONS, palette, Text } from '@/ui';

const SIZE = 40;
const TOP = 8;
const GROUP = 46;
/**
 * The whole marker is tappable, so it must not be bigger than the space grouping guarantees between
 * pins (GROUP_PX in cluster.ts). Otherwise a tap on one place opens its neighbour.
 */
const MARKER_WIDTH = 56;
/** The pin tip is at the bottom of the marker. */
export const PIN_ANCHOR = { x: 0.5, y: 1 };
export const LABEL_ANCHOR = { x: 0.5, y: 0 };

export function SpotPin({
  spot,
  discovered,
  selected,
  pending = false,
  onPress,
}: {
  spot: Spot;
  discovered: boolean;
  selected: boolean;
  /** Submitted by you and waiting for an admin. */
  pending?: boolean;
  onPress(): void;
}) {
  const scale = useSharedValue(0);
  const glow = useSharedValue(0);

  useEffect(() => {
    scale.set(withSpring(selected ? 1.15 : 1, { mass: 1, damping: 14, stiffness: 180 }));
  }, [selected, scale]);

  useEffect(() => {
    glow.set(selected ? withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1) : 0);
  }, [selected, glow]);

  const body = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const halo = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - glow.value),
    transform: [{ scale: 1 + glow.value * 0.6 }],
  }));

  const color = discovered ? spot.gradient[0] : palette.white;
  const iconColor = discovered ? palette.white : palette.n600;

  return (
    <Pressable
      onPress={onPress}
      style={{ opacity: pending ? 0.8 : 1 }}
      accessibilityRole="button"
      accessibilityLabel={`${spot.name}${pending ? ', waiting for approval' : discovered ? ', discovered' : ', not discovered yet'}`}>
      <Animated.View style={[styles.wrap, body]}>
        {selected ? (
          <Animated.View style={[styles.halo, { backgroundColor: discovered ? color : palette.lagoon }, halo]} />
        ) : null}
        <View
          style={[
            styles.pin,
            { backgroundColor: color, borderColor: selected ? palette.lagoon : discovered ? palette.white : 'rgba(0,0,0,0.08)' },
          ]}>
          <Ionicons name={CATEGORY_ICONS[spot.category]} size={18} color={iconColor} />
          {pending ? (
            <View style={[styles.lock, { backgroundColor: palette.coral }]}>
              <Ionicons name="hourglass" size={8} color={palette.white} />
            </View>
          ) : !discovered ? (
            <View style={styles.lock}>
              <Ionicons name="lock-closed" size={8} color={palette.white} />
            </View>
          ) : null}
        </View>
        <View style={[styles.tail, { borderTopColor: discovered ? color : palette.white }]} />
      </Animated.View>
    </Pressable>
  );
}

/** Name of the selected place. A marker of its own, so it never catches taps meant for other pins. */
export function SpotLabel({ name }: { name: string }) {
  return (
    <Animated.View entering={FadeIn.duration(200)} style={styles.label}>
      <Text variant="caption" numberOfLines={1} style={{ color: palette.n900, fontSize: 12, lineHeight: 15 }}>
        {name}
      </Text>
    </Animated.View>
  );
}

/** Several places close together. Tapping it zooms in until they separate. */
export function GroupPin({ count, found, onPress }: { count: number; found: number; onPress(): void }) {
  const done = found === count;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${count} places here, ${found} discovered. Zoom in`}
      style={({ pressed }) => [
        styles.group,
        {
          backgroundColor: done ? palette.lagoonDeep : palette.white,
          borderColor: done ? palette.white : found > 0 ? palette.lagoon : 'rgba(0,0,0,0.12)',
          transform: [{ scale: pressed ? 0.92 : 1 }],
        },
      ]}>
      <Text variant="heading" style={{ color: done ? palette.white : palette.n900, fontSize: 16, lineHeight: 20 }}>
        {count}
      </Text>
    </Pressable>
  );
}

const shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.28,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 3 },
  elevation: 5,
} as const;

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', width: MARKER_WIDTH, paddingTop: TOP, transformOrigin: 'bottom' },
  halo: { position: 'absolute', top: TOP, width: SIZE, height: SIZE, borderRadius: SIZE / 2 },
  pin: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  group: {
    width: GROUP,
    height: GROUP,
    borderRadius: GROUP / 2,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  lock: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: palette.n600,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: palette.white,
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
  label: {
    maxWidth: 190,
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    elevation: 3,
  },
});
