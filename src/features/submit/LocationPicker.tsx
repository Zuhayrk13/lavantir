import Ionicons from '@expo/vector-icons/Ionicons';
import Mapbox from '@rnmapbox/maps';
import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { LngLat } from '@/data/types';
import { prepareMapbox } from '@/features/map/config';
import { STYLE_URLS } from '@/features/map/mapStyles';
import { useSatellite } from '@/features/map/useSatellite';
import { Text, useTheme } from '@/ui';

/**
 * Move the map under a fixed pin to choose a place. Without a Mapbox token (demo builds),
 * the user can still use their current position.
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
  const camera = useRef<Mapbox.Camera>(null);
  const hasMap = prepareMapbox();
  const satellite = useSatellite(true);

  const useMine = () => {
    if (!myLocation) return;
    onChange(myLocation);
    camera.current?.setCamera({ centerCoordinate: myLocation, zoomLevel: 15.5, animationDuration: 800 });
  };

  return (
    <View style={[styles.wrap, { height, borderColor: theme.colors.border, borderRadius: theme.radii.lg }]}>
      {hasMap && satellite === null ? null : hasMap ? (
        <Mapbox.MapView
          style={StyleSheet.absoluteFill}
          styleURL={satellite ? STYLE_URLS.satellite : STYLE_URLS.standard}
          scaleBarEnabled={false}
          pitchEnabled={false}
          rotateEnabled={false}
          logoPosition={{ bottom: 6, left: 6 }}
          attributionPosition={{ bottom: 6, right: 6 }}
          onMapIdle={(state) => onChange(state.properties.center as LngLat)}>
          {satellite ? null : <Mapbox.StyleImport id="basemap" existing config={{ lightPreset: theme.dark ? 'night' : 'day' }} />}
          <Mapbox.Camera ref={camera} defaultSettings={{ centerCoordinate: value ?? initialCenter, zoomLevel: value ? 15.5 : 10 }} />
        </Mapbox.MapView>
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.noMap, { backgroundColor: theme.colors.surface }]}>
          <Text color="textMuted" style={{ textAlign: 'center' }}>
            {value ? `Pinned at ${value[1].toFixed(5)}, ${value[0].toFixed(5)}` : 'Use your location to place the pin.'}
          </Text>
        </View>
      )}
      {hasMap ? (
        <View pointerEvents="none" style={styles.pin}>
          <Ionicons name="location" size={40} color={theme.colors.accent} />
        </View>
      ) : null}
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
  noMap: { alignItems: 'center', justifyContent: 'center', padding: 16 },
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
