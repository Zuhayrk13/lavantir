import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import type { LngLat } from '@/data/types';

import { MapMarker } from './MapMarker';

/** Where you are: the browser map has no location dot of its own. */
export function UserPuck({ coordinate }: { coordinate: LngLat | null }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.set(withRepeat(withTiming(1, { duration: 2000, easing: Easing.out(Easing.quad) }), -1));
  }, [pulse]);
  const halo = useAnimatedStyle(() => ({ opacity: 0.45 * (1 - pulse.value), transform: [{ scale: 1 + pulse.value * 1.8 }] }));
  if (!coordinate) return null;
  return (
    <MapMarker coordinate={coordinate} pointerEvents="none">
      <View accessibilityLabel="You are here" style={styles.box}>
        <Animated.View style={[styles.dot, styles.halo, halo]} />
        <View style={[styles.dot, styles.core]} />
      </View>
    </MapMarker>
  );
}

const BLUE = '#2F7BF6';
const styles = StyleSheet.create({
  box: { width: 20, height: 20 },
  dot: { position: 'absolute', width: 20, height: 20, borderRadius: 10, backgroundColor: BLUE },
  halo: {},
  core: { borderWidth: 3, borderColor: '#fff', boxShadow: '0 1px 5px rgba(0,0,0,0.35)' },
});
