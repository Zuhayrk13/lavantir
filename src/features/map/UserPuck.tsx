import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import type { LngLat } from '@/data/types';

import { MapMarker } from './MapMarker';

/** Where you are. */
export function UserPuck({ coordinate }: { coordinate: LngLat | null }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.set(withRepeat(withTiming(1, { duration: 2000, easing: Easing.out(Easing.quad) }), -1));
  }, [pulse]);
  const halo = useAnimatedStyle(() => ({ opacity: 0.45 * (1 - pulse.value), transform: [{ scale: 0.4 + pulse.value * 0.6 }] }));
  if (!coordinate) return null;
  return (
    <MapMarker coordinate={coordinate} passive>
      <View accessibilityLabel="You are here" style={styles.box}>
        <Animated.View style={[styles.halo, halo]} />
        <View style={styles.core} />
      </View>
    </MapMarker>
  );
}

const BLUE = '#2F7BF6';
const styles = StyleSheet.create({
  // As large as the halo gets: phones cut off whatever sticks out of a marker.
  box: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 56, height: 56, borderRadius: 28, backgroundColor: BLUE },
  core: { width: 20, height: 20, borderRadius: 10, backgroundColor: BLUE, borderWidth: 3, borderColor: '#fff', boxShadow: '0 1px 5px rgba(0,0,0,0.35)' },
});
