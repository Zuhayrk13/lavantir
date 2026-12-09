import Mapbox from '@rnmapbox/maps';
import * as Haptics from 'expo-haptics';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';

import { useMyDiscoveries, useSpots } from '@/data/hooks';
import type { LngLat, Spot } from '@/data/types';
import { REVEAL_RADIUS_M } from '@/lib/geo';
import { singleFlight } from '@/lib/singleFlight';
import { useTheme } from '@/ui';

import { cameraForSpot, FLY_IN_DURATION_MS, FLY_IN_START, ISLAND_OVERVIEW } from './camera';
import { getMapboxToken } from './config';
import { FogLayer } from './FogLayer';
import { MapOverlay } from './MapOverlay';
import { MissingTokenNotice } from './MissingTokenNotice';
import { SpotPin } from './SpotPin';
import { SpotSheet } from './SpotSheet';
import { UnlockCelebration } from './UnlockCelebration';
import { useReveal } from './useReveal';
import { useUserLocation } from './useUserLocation';

const STYLE_LIGHT = 'mapbox://styles/mapbox/outdoors-v12';
const STYLE_DARK = 'mapbox://styles/mapbox/dark-v11';

let tokenApplied = false;

export function MapScreen() {
  const token = getMapboxToken();
  if (!token) return <MissingTokenNotice />;
  if (!tokenApplied) {
    Mapbox.setAccessToken(token);
    tokenApplied = true;
  }
  return <IslandMap />;
}

function IslandMap() {
  const theme = useTheme();
  const camera = useRef<Mapbox.Camera>(null);
  const { data: spots = [] } = useSpots();
  const { discoveredIds, discover } = useMyDiscoveries();
  const location = useUserLocation();
  const [selected, setSelected] = useState<Spot | null>(null);
  const [celebrating, setCelebrating] = useState<Spot | null>(null);
  const { revealing, start: startReveal } = useReveal();

  const holes = useMemo(
    () =>
      spots
        .filter((s) => discoveredIds.has(s.id))
        .map((s) => ({
          center: s.coordinate as LngLat,
          radiusM: revealing?.spotId === s.id ? revealing.radiusM : REVEAL_RADIUS_M,
        })),
    [spots, discoveredIds, revealing],
  );

  const showIsland = useCallback(() => {
    setSelected(null);
    camera.current?.setCamera({ ...ISLAND_OVERVIEW, animationDuration: 1600, animationMode: 'flyTo' });
  }, []);

  const select = useCallback((spot: Spot) => {
    setSelected(spot);
    camera.current?.setCamera({ ...cameraForSpot(spot), animationMode: 'flyTo' });
  }, []);

  const unlock = useMemo(
    () =>
      singleFlight(async (spot: Spot) => {
        if (discoveredIds.has(spot.id)) return;
        // Start the reveal first so the new hole never flashes at full size before animating.
        startReveal(spot.id);
        try {
          await discover(spot.id);
        } catch {
          Alert.alert('Could not save your discovery', 'Please try again.');
          return;
        }
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        // Pull back so the colour visibly spreads across the surrounding area.
        camera.current?.setCamera({
          centerCoordinate: spot.coordinate,
          zoomLevel: 12.6,
          pitch: 55,
          animationDuration: 1200,
          animationMode: 'easeTo',
        });
        setCelebrating(spot);
      }),
    [discover, discoveredIds, startReveal],
  );
  const endCelebration = useCallback(() => setCelebrating(null), []);

  return (
    <View style={styles.fill}>
      <Mapbox.MapView
        style={styles.fill}
        styleURL={theme.dark ? STYLE_DARK : STYLE_LIGHT}
        scaleBarEnabled={false}
        logoPosition={{ bottom: 100, left: 16 }}
        attributionPosition={{ bottom: 100, right: 16 }}
        onDidFinishLoadingMap={() =>
          camera.current?.setCamera({ ...ISLAND_OVERVIEW, animationDuration: FLY_IN_DURATION_MS, animationMode: 'flyTo' })
        }
        onPress={() => selected && showIsland()}>
        <Mapbox.Camera ref={camera} defaultSettings={FLY_IN_START} />
        <Mapbox.RasterDemSource id="terrain-dem" url="mapbox://mapbox.mapbox-terrain-dem-v1" tileSize={514} maxZoomLevel={14}>
          <Mapbox.Terrain style={{ exaggeration: 1.4 }} />
        </Mapbox.RasterDemSource>
        <Mapbox.Atmosphere
          style={{
            color: theme.dark ? '#1b2424' : '#dff3f2',
            highColor: theme.dark ? '#0c1414' : '#9fd9f3',
            horizonBlend: 0.08,
            spaceColor: theme.dark ? '#050808' : '#bfe6f7',
          }}
        />
        <FogLayer holes={holes} />
        {location.permission === 'granted' ? <Mapbox.LocationPuck puckBearingEnabled pulsing={{ isEnabled: true }} /> : null}
        {spots.map((spot) => (
          <Mapbox.MarkerView key={spot.id} coordinate={spot.coordinate} allowOverlap anchor={{ x: 0.5, y: 1 }}>
            <SpotPin
              spot={spot}
              discovered={discoveredIds.has(spot.id)}
              selected={selected?.id === spot.id}
              onPress={() => select(spot)}
            />
          </Mapbox.MarkerView>
        ))}
      </Mapbox.MapView>
      <MapOverlay spots={spots} discoveredCount={discoveredIds.size} onPickSpot={select} onRecenter={showIsland} />
      <SpotSheet
        spot={selected}
        userLocation={location.coordinate}
        onClose={() => selected && showIsland()}
        onUnlock={unlock}
        onRequestLocation={() => (location.canAskAgain ? location.retry() : Linking.openSettings())}
      />
      {celebrating ? (
        <UnlockCelebration
          spot={celebrating}
          discovered={discoveredIds.size}
          total={spots.length}
          onDone={endCelebration}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
