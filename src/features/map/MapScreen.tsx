import Mapbox from '@rnmapbox/maps';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMyDiscoveries, useSpots, useUserList } from '@/data/hooks';
import { usePrefs } from '@/data/prefs';
import type { LngLat, Spot } from '@/data/types';
import { computeBadges, type Badge } from '@/lib/badges';
import type { MapFilter } from '@/lib/categories';
import { distanceMeters, isInMauritius, isWithinUnlockRange, REVEAL_RADIUS_M } from '@/lib/geo';
import { haptics } from '@/lib/haptics';
import { toast } from '@/ui';

import {
  CAMERA_BOUNDS,
  cameraForSpot,
  FLY_IN_DURATION_MS,
  FLY_IN_START,
  ISLAND_OVERVIEW,
  MIN_ZOOM,
  ORBIT_STEP_DEG,
  ORBIT_STEP_MS,
  previewCameraForSpot,
} from './camera';
import { getMapboxToken } from './config';
import { FogLayer, WorldMask } from './FogLayer';
import { MapOverlay } from './MapOverlay';
import { LIGHT_LABEL, LIGHT_ORDER, lightPresetFor, SATELLITE_SEA, STYLE_URLS, WATER_COLOR } from './mapStyles';
import { MissingTokenNotice } from './MissingTokenNotice';
import { NearbyBanner } from './NearbyBanner';
import { SpotCarousel, type SpotCarouselHandle } from './SpotCarousel';
import { PIN_ANCHOR, SpotPin } from './SpotPin';
import { SpotSheet } from './SpotSheet';
import { UnlockCelebration } from './UnlockCelebration';
import { useReveal } from './useReveal';
import { useUserLocation } from './useUserLocation';

let tokenApplied = false;

function applyTokenOnce(token: string) {
  if (tokenApplied) return;
  Mapbox.setAccessToken(token);
  if (__DEV__) {
    // Surface native Mapbox errors (bad token, failed tiles, style errors) in the Metro log.
    Mapbox.Logger.setLogCallback((log) => {
      if (log.level === 'error') console.warn(`[Mapbox ${log.level}] ${log.tag ?? ''} ${log.message}`);
      return true;
    });
  }
  tokenApplied = true;
}

export function MapScreen() {
  const token = getMapboxToken();
  if (!token) return <MissingTokenNotice />;
  applyTokenOnce(token);
  return <IslandMap />;
}

/** Space taken by the floating tab bar. */
const TAB_BAR = 84;
const CAROUSEL_HEIGHT = 112;
const TOUR_STOP_MS = 7000;

function IslandMap() {
  const insets = useSafeAreaInsets();
  const camera = useRef<Mapbox.Camera>(null);
  const carousel = useRef<SpotCarouselHandle>(null);
  const params = useLocalSearchParams<{ spot?: string }>();
  const { data: spots = [] } = useSpots();
  const { discoveredIds, discover } = useMyDiscoveries();
  const saved = useUserList('saved');
  const location = useUserLocation();
  const mapStyle = usePrefs((s) => s.mapStyle);
  const lightMode = usePrefs((s) => s.lightMode);
  const orbitEnabled = usePrefs((s) => s.orbit);
  const setPref = usePrefs((s) => s.set);
  const [selected, setSelected] = useState<Spot | null>(null);
  const [celebrating, setCelebrating] = useState<{ spot: Spot; badges: Badge[] } | null>(null);
  const [filter, setFilter] = useState<MapFilter>('all');
  const [touring, setTouring] = useState(false);
  const { revealing, start: startReveal } = useReveal();

  // Re-evaluate the live lighting every few minutes so dusk turns into night while the app is open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5 * 60_000);
    return () => clearInterval(t);
  }, []);
  const lightPreset = lightPresetFor(lightMode, new Date(now));

  const matches = useCallback(
    (s: Spot) => {
      if (filter === 'all') return true;
      if (filter === 'saved') return saved.ids.has(s.id);
      if (filter === 'undiscovered') return !discoveredIds.has(s.id);
      return s.category === filter;
    },
    [filter, saved.ids, discoveredIds],
  );

  const carouselSpots = useMemo(() => {
    const list = spots.filter(matches);
    const here = location.coordinate;
    return here ? [...list].sort((a, b) => distanceMeters(here, a.coordinate) - distanceMeters(here, b.coordinate)) : list;
  }, [spots, matches, location.coordinate]);

  // An undiscovered spot you are standing at right now.
  const here = location.coordinate;
  const nearby = useMemo(
    () => (here ? spots.find((s) => !discoveredIds.has(s.id) && isWithinUnlockRange(here, s.coordinate)) ?? null : null),
    [here, spots, discoveredIds],
  );
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (nearby && announced.current !== nearby.id) {
      announced.current = nearby.id;
      haptics.warning();
    }
  }, [nearby]);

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

  // ---- Camera motion (orbit around a spot, island tour). Any touch on the map stops it.
  const motion = useRef<{ timers: ReturnType<typeof setTimeout>[]; interval: ReturnType<typeof setInterval> | null }>({
    timers: [],
    interval: null,
  });
  const stopMotion = useCallback(() => {
    motion.current.timers.forEach(clearTimeout);
    motion.current.timers = [];
    if (motion.current.interval) clearInterval(motion.current.interval);
    motion.current.interval = null;
    setTouring(false);
  }, []);
  useEffect(() => stopMotion, [stopMotion]);
  const stopIfMoving = useCallback(() => {
    if (motion.current.interval || motion.current.timers.length) stopMotion();
  }, [stopMotion]);

  const startOrbit = useCallback((startHeading: number) => {
    let heading = startHeading;
    const step = () => {
      heading = (heading + ORBIT_STEP_DEG) % 360;
      camera.current?.setCamera({ heading, animationDuration: ORBIT_STEP_MS, animationMode: 'linearTo' });
    };
    step();
    motion.current.interval = setInterval(step, ORBIT_STEP_MS);
  }, []);

  const flyToSpot = useCallback(
    (spot: Spot) => {
      const cam = cameraForSpot(spot);
      camera.current?.setCamera({ ...cam, animationMode: 'flyTo' });
      if (orbitEnabled) motion.current.timers.push(setTimeout(() => startOrbit(cam.heading), cam.animationDuration + 100));
    },
    [orbitEnabled, startOrbit],
  );

  const showIsland = useCallback(() => {
    stopMotion();
    setSelected(null);
    camera.current?.setCamera({ ...ISLAND_OVERVIEW, animationDuration: 1800, animationMode: 'flyTo' });
  }, [stopMotion]);

  const select = useCallback(
    (spot: Spot) => {
      stopMotion();
      haptics.light();
      setSelected(spot);
      carousel.current?.scrollTo(spot.id);
      flyToSpot(spot);
    },
    [stopMotion, flyToSpot],
  );

  const preview = useCallback(
    (spot: Spot) => {
      stopMotion();
      camera.current?.setCamera({ ...previewCameraForSpot(spot), animationMode: 'flyTo' });
    },
    [stopMotion],
  );

  // Opened from elsewhere with ?spot=<id> (e.g. "Show on map" on a spot page).
  const handledParam = useRef<string | null>(null);
  useEffect(() => {
    const id = params.spot;
    if (!id || handledParam.current === id || spots.length === 0) return;
    const spot = spots.find((s) => s.id === id);
    if (!spot) return;
    handledParam.current = id;
    const t = setTimeout(() => select(spot), 400);
    return () => clearTimeout(t);
  }, [params.spot, spots, select]);

  const tour = useCallback(() => {
    if (touring) return stopMotion();
    const list = carouselSpots.length ? carouselSpots : spots;
    if (list.length === 0) return;
    stopMotion();
    setSelected(null);
    setTouring(true);
    toast('Island tour: touch the map to stop', 'play');
    list.forEach((spot, i) => {
      motion.current.timers.push(
        setTimeout(() => {
          carousel.current?.scrollTo(spot.id);
          const cam = cameraForSpot(spot);
          camera.current?.setCamera({ ...cam, zoomLevel: 14.6, animationDuration: 3600, animationMode: 'flyTo' });
          // Drift around the spot while we are there.
          motion.current.timers.push(
            setTimeout(
              () =>
                camera.current?.setCamera({
                  heading: cam.heading + 40,
                  animationDuration: TOUR_STOP_MS - 3800,
                  animationMode: 'linearTo',
                }),
              3700,
            ),
          );
        }, i * TOUR_STOP_MS),
      );
    });
    motion.current.timers.push(
      setTimeout(() => {
        setTouring(false);
        camera.current?.setCamera({ ...ISLAND_OVERVIEW, animationDuration: 2500, animationMode: 'flyTo' });
      }, list.length * TOUR_STOP_MS),
    );
  }, [touring, carouselSpots, spots, stopMotion]);

  const locate = useCallback(() => {
    const here = location.coordinate;
    if (location.permission !== 'granted') {
      if (location.canAskAgain) location.retry();
      else Linking.openSettings();
      return;
    }
    if (!here) return toast('Finding your location…', 'navigate');
    if (!isInMauritius(here)) return toast('You are not in Mauritius right now', 'airplane');
    stopMotion();
    camera.current?.setCamera({ centerCoordinate: here, zoomLevel: 14, pitch: 50, animationDuration: 1600, animationMode: 'flyTo' });
  }, [location, stopMotion]);

  const toggleStyle = useCallback(() => {
    const next = mapStyle === 'standard' ? 'satellite' : 'standard';
    setPref('mapStyle', next);
    toast(next === 'satellite' ? 'Satellite view' : '3D map', next === 'satellite' ? 'earth' : 'map');
  }, [mapStyle, setPref]);

  const cycleLight = useCallback(() => {
    const next = LIGHT_ORDER[(LIGHT_ORDER.indexOf(lightMode) + 1) % LIGHT_ORDER.length];
    setPref('lightMode', next);
    toast(next === 'auto' ? `Live light (${lightPresetFor('auto')} in Mauritius)` : LIGHT_LABEL[next], 'sunny');
  }, [lightMode, setPref]);

  const unlockNow = useCallback(
    async (spot: Spot) => {
        if (discoveredIds.has(spot.id)) return;
        stopMotion();
        // Start the reveal first so the new hole never flashes at full size before animating.
        startReveal(spot.id);
        // The database checks this position is within 200 m. Development builds can simulate being there.
        const here = location.coordinate;
        const at = here && isWithinUnlockRange(here, spot.coordinate) ? here : __DEV__ ? spot.coordinate : here ?? undefined;
        try {
          await discover(spot.id, at);
        } catch (e) {
          Alert.alert('Could not unlock this spot', e instanceof Error ? e.message : 'Please try again.');
          return;
        }
        haptics.success();
        // Pull back so the colour visibly spreads across the surrounding area.
        camera.current?.setCamera({
          centerCoordinate: spot.coordinate,
          zoomLevel: 12.6,
          pitch: 55,
          animationDuration: 1200,
          animationMode: 'easeTo',
        });
        // Badges that this discovery just completed.
        const before = computeBadges({ spots, discoveredIds, posts: 0, saved: 0 });
        const after = computeBadges({ spots, discoveredIds: new Set(discoveredIds).add(spot.id), posts: 0, saved: 0 });
        setCelebrating({ spot, badges: after.filter((b, i) => b.earned && !before[i].earned) });
    },
    [discover, discoveredIds, startReveal, stopMotion, spots, location.coordinate],
  );
  // One unlock at a time: a double tap while saving is ignored.
  const unlocking = useRef(false);
  const unlock = useCallback(
    async (spot: Spot) => {
      if (unlocking.current) return;
      unlocking.current = true;
      try {
        await unlockNow(spot);
      } finally {
        unlocking.current = false;
      }
    },
    [unlockNow],
  );
  const endCelebration = useCallback(() => setCelebrating(null), []);

  const night = lightPreset === 'night';
  const fog =
    mapStyle === 'satellite'
      ? { color: '#14202a', opacity: 0.38 }
      : night
        ? { color: '#02060d', opacity: 0.35 }
        : { color: '#4a5866', opacity: 0.26 };
  const tabSpace = Math.max(insets.bottom, 12) + TAB_BAR;

  return (
    <View style={styles.fill}>
      <View style={styles.fill} onTouchStart={stopIfMoving}>
        <Mapbox.MapView
          style={styles.fill}
          styleURL={STYLE_URLS[mapStyle]}
          scaleBarEnabled={false}
          logoPosition={{ bottom: tabSpace + 8, left: 16 }}
          attributionPosition={{ bottom: tabSpace + 8, right: 16 }}
          onDidFinishLoadingMap={() =>
            camera.current?.setCamera({ ...ISLAND_OVERVIEW, animationDuration: FLY_IN_DURATION_MS, animationMode: 'flyTo' })
          }
          onMapLoadingError={() => console.warn('[Mapbox] map failed to load')}
          onPress={() => selected && showIsland()}>
          <Mapbox.StyleImport
            id="basemap"
            existing
            config={
              mapStyle === 'standard'
                ? { lightPreset, colorWater: WATER_COLOR, show3dObjects: true, showPointOfInterestLabels: true }
                : { lightPreset, showPointOfInterestLabels: true }
            }
          />
          <Mapbox.Camera
            ref={camera}
            defaultSettings={FLY_IN_START}
            maxBounds={CAMERA_BOUNDS}
            minZoomLevel={MIN_ZOOM}
          />
          <Mapbox.RasterDemSource id="terrain-dem" url="mapbox://mapbox.mapbox-terrain-dem-v1" tileSize={512} maxZoomLevel={14}>
            <Mapbox.Terrain style={{ exaggeration: 1.5 }} />
          </Mapbox.RasterDemSource>
          <FogLayer holes={holes} color={fog.color} opacity={fog.opacity} />
          <WorldMask color={mapStyle === 'satellite' ? SATELLITE_SEA : WATER_COLOR} />
          {location.permission === 'granted' ? <Mapbox.LocationPuck puckBearingEnabled pulsing={{ isEnabled: true }} /> : null}
          {spots.map((spot) => (
            <Mapbox.MarkerView key={spot.id} coordinate={spot.coordinate} allowOverlap anchor={PIN_ANCHOR}>
              <SpotPin
                spot={spot}
                discovered={discoveredIds.has(spot.id)}
                selected={selected?.id === spot.id}
                dimmed={!matches(spot)}
                pending={spot.status === 'pending'}
                onPress={() => select(spot)}
              />
            </Mapbox.MarkerView>
          ))}
        </Mapbox.MapView>
      </View>
      <MapOverlay
        spots={spots}
        discoveredCount={discoveredIds.size}
        filter={filter}
        onFilter={(f) => {
          setFilter(f);
          if (f === 'saved' && saved.ids.size === 0) toast('Save spots with the bookmark button', 'bookmark-outline');
        }}
        onPickSpot={select}
        onRecenter={showIsland}
        onLocate={locate}
        mapStyle={mapStyle}
        onToggleStyle={toggleStyle}
        lightMode={lightMode}
        onCycleLight={cycleLight}
        touring={touring}
        onTour={tour}
        showControls={!selected}
        controlsBottom={tabSpace + CAROUSEL_HEIGHT + 16}
      />
      {nearby && !celebrating ? (
        <NearbyBanner spot={nearby} top={insets.top + 110} onUnlock={() => unlock(nearby)} />
      ) : null}
      {!selected ? (
        <SpotCarousel
          ref={carousel}
          spots={carouselSpots}
          discoveredIds={discoveredIds}
          savedIds={saved.ids}
          userLocation={location.coordinate}
          bottom={tabSpace + 8}
          onFocus={preview}
          onOpen={select}
        />
      ) : null}
      <SpotSheet
        spot={selected}
        userLocation={location.coordinate}
        onClose={() => selected && showIsland()}
        onUnlock={unlock}
        onRequestLocation={() => (location.canAskAgain ? location.retry() : Linking.openSettings())}
      />
      {celebrating ? (
        <UnlockCelebration
          spot={celebrating.spot}
          newBadges={celebrating.badges}
          discovered={discoveredIds.size}
          total={spots.length}
          onDone={endCelebration}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
