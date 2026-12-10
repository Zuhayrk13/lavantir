import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import type { Spot } from '@/data/types';
import { CATEGORY_ICONS, palette, Text } from '@/ui';

const SIZE = 40;
/** Top padding + circle + tail (8 px, overlapping the circle by 2) = the pin tip. */
const PIN_HEIGHT = SIZE * 0.1 + SIZE + 6;
const LABEL_SLOT = { width: 170, height: 26 };
/** Where the pin tip sits inside the marker, for MarkerView's `anchor`. */
export const PIN_ANCHOR = { x: 0.5, y: PIN_HEIGHT / (PIN_HEIGHT + LABEL_SLOT.height) };

export function SpotPin({
  spot,
  discovered,
  selected,
  dimmed,
  pending = false,
  onPress,
}: {
  spot: Spot;
  discovered: boolean;
  selected: boolean;
  /** Not matching the current filter. */
  dimmed?: boolean;
  /** Submitted by you and waiting for an admin. */
  pending?: boolean;
  onPress(): void;
}) {
  const scale = useSharedValue(0);
  const glow = useSharedValue(0);

  useEffect(() => {
    scale.value = withSpring(selected ? 1.3 : dimmed ? 0.7 : 1, { damping: 12, stiffness: 180 });
  }, [selected, dimmed, scale]);

  useEffect(() => {
    glow.value = discovered || selected ? withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1) : 0;
  }, [discovered, selected, glow]);

  const body = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const halo = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - glow.value),
    transform: [{ scale: 1 + glow.value * 0.9 }],
  }));

  const color = discovered ? spot.gradient[0] : palette.white;
  const iconColor = discovered ? palette.white : palette.n600;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      style={{ opacity: dimmed ? 0.45 : pending ? 0.8 : 1, alignItems: 'center' }}
      accessibilityRole="button"
      accessibilityLabel={`${spot.name}${pending ? ', waiting for approval' : discovered ? ', discovered' : ', not discovered yet'}`}>
      <Animated.View style={[styles.wrap, body]}>
        {discovered || selected ? (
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
      {/* Fixed-size slot so the marker never changes size (keeps the map anchor on the pin tip). */}
      <View style={styles.labelSlot} pointerEvents="none">
        {selected ? (
          <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)} style={styles.label}>
            <Text variant="caption" numberOfLines={1} style={{ color: palette.n900, fontSize: 12, lineHeight: 15 }}>
              {spot.name}
            </Text>
          </Animated.View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', width: SIZE * 2, height: PIN_HEIGHT, justifyContent: 'flex-start', paddingTop: SIZE * 0.1 },
  halo: { position: 'absolute', top: SIZE * 0.1, width: SIZE, height: SIZE, borderRadius: SIZE / 2 },
  pin: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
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
  labelSlot: { width: LABEL_SLOT.width, height: LABEL_SLOT.height, alignItems: 'center', justifyContent: 'center' },
  label: {
    maxWidth: LABEL_SLOT.width,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});
