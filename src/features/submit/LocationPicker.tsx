import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { LngLat } from '@/data/types';
import { MapCanvas } from '@/features/map/MapCanvas';
import type { MapHandle } from '@/features/map/mapTypes';
import { Text, useTheme } from '@/ui';

/**
 * Move the map under a fixed pin to choose a place.
 */
export function LocationPicker({
  value,
  onChange,
  initialCenter,
  myLocation,
  height = 240,
}: {
  value: LngLat | null;
  onChange(at: LngLat): void;
  initialCenter: LngLat;
  myLocation: LngLat | null;
  height?: number;
}) {
  const theme = useTheme();
  const camera = useRef<MapHandle>(null);

  const useMine = () => {
    if (!myLocation) return;
    onChange(myLocation);
    camera.current?.setCamera({ centerCoordinate: myLocation, zoomLevel: 15.5, animationDuration: 800 });
  };

  return (
    <View style={[styles.wrap, { height, borderColor: theme.colors.border, borderRadius: theme.radii.lg }]}>
      <MapCanvas
        ref={camera}
        preset={theme.dark ? 'night' : 'day'}
        flat
        start={{ centerCoordinate: value ?? initialCenter, zoomLevel: value ? 15.5 : 10 }}
        onRest={(view) => onChange(view.center)}
      />
      <View pointerEvents="none" style={styles.pin}>
        <Ionicons name="location" size={40} color={theme.colors.accent} />
      </View>
      <Pressable
        onPress={useMine}
        disabled={!myLocation}
        accessibilityRole="button"
        accessibilityLabel="Use my location"
        style={[styles.mine, { backgroundColor: theme.colors.surface, opacity: myLocation ? 1 : 0.5 }]}>
        <Ionicons name="navigate" size={16} color={theme.colors.primary} />
        <Text variant="caption">I’m here</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', borderWidth: 1 },
  // The pin's tip sits on the map centre.
  pin: { position: 'absolute', left: '50%', top: '50%', marginLeft: -20, marginTop: -38 },
  mine: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 17,
  },
});
