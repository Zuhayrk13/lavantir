import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeInUp,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type { Spot } from '@/data/types';
import { palette, Text } from '@/ui';
import { CENTERED } from '@/ui/layout';

/** Shown when you are standing at a spot you can unlock, or that still counts for a challenge. */
export function NearbyBanner({
  spot,
  top,
  checkIn = false,
  onUnlock,
}: {
  spot: Spot;
  top: number;
  /** Already discovered: the visit only counts for a challenge. */
  checkIn?: boolean;
  onUnlock(): void;
}) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(withSequence(withTiming(1.04, { duration: 700 }), withTiming(1, { duration: 700 })), -1);
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  return (
    <Animated.View entering={FadeInUp.springify().damping(16)} exiting={FadeOutUp.duration(200)} style={[styles.wrap, { top }]}>
      <Animated.View style={style}>
        <Pressable onPress={onUnlock} accessibilityRole="button" accessibilityLabel={`${checkIn ? 'Check in at' : 'Unlock'} ${spot.name}`}>
          <LinearGradient colors={[palette.lagoon, palette.lagoonDeep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
            <View style={styles.icon}>
              <Ionicons name="sparkles" size={20} color={palette.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="label" style={{ color: 'rgba(255,255,255,0.85)', fontSize: 10, lineHeight: 12 }}>
                {checkIn ? 'Counts for your challenge' : 'You are here'}
              </Text>
              <Text variant="heading" numberOfLines={1} style={{ color: palette.white, fontSize: 16 }}>
                {spot.name}
              </Text>
            </View>
            <View style={styles.cta}>
              <Text variant="caption" style={{ color: palette.lagoonDeep, fontFamily: 'PlusJakartaSans_700Bold' }}>
                {checkIn ? 'Check in' : 'Unlock'}
              </Text>
            </View>
          </LinearGradient>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, ...CENTERED },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 22,
    shadowColor: palette.lagoonDeep,
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cta: { backgroundColor: palette.white, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
});
