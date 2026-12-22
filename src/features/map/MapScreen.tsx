import Mapbox from '@rnmapbox/maps';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMyChallenges, useMyDiscoveries, useSpots, useUserList } from '@/data/hooks';
import { useSyncStore } from '@/data/offline/syncStore';
import { usePrefs } from '@/data/prefs';
import type { Spot } from '@/data/types';
import { computeBadges, type Badge } from '@/lib/badges';
import type { MapFilter } from '@/lib/categories';
import { challengesToScore } from '@/lib/challenges';
import { boundsOf, buildRevealed, distanceMeters, isInMauritius, isWithinUnlockRange, MAX_REVEAL_RADIUS_M, revealRadii } from '@/lib/geo';
import { haptics } from '@/lib/haptics';
import { openLocationSettings } from '@/lib/openSettings';
import { clearedPercent, districtBounds, districtProgress, DISTRICTS } from '@/lib/regions';
import { SyncStatus } from '@/features/sync/SyncStatus';
import { toast } from '@/ui';
import { Alert } from '@/ui/alert';

import {
  CAMERA_BOUNDS,
  cameraForBounds,
  cameraForSpot,
  FLY_IN_DURATION_MS,
  FLY_IN_START,
  ISLAND_OVERVIEW,
  MIN_ZOOM,
  ORBIT_STEP_DEG,
  ORBIT_STEP_MS,
  previewCameraForSpot,
  tourStops,
} from './camera';
import { ClearedCard } from './ClearedCard';
import { drawDistanceM, groupPins, MAX_GROUP_ZOOM, zoomStep, zoomToSplit, type PinGroup } from './cluster';
import { prepareMapbox } from './config';
import { FogLayer, WorldMask } from './FogLayer';
import { MapMarker } from './MapMarker';
import { MapOverlay } from './MapOverlay';
import { LIGHT_LABEL, LIGHT_ORDER, lightPresetFor, mixColors, SATELLITE_SEA, STYLE_URLS, WATER_COLOR } from './mapStyles';
import { MissingTokenNotice } from './MissingTokenNotice';
import { NearbyBanner } from './NearbyBanner';
import { SpotCarousel, type SpotCarouselHandle } from './SpotCarousel';
import { GroupPin, LABEL_ANCHOR, PIN_ANCHOR, SpotLabel, SpotPin } from './SpotPin';
import { SpotSheet } from './SpotSheet';
import { UnlockCelebration } from './UnlockCelebration';
import { REVEAL_DURATION_MS } from './reveal';
import { useReveal } from './useReveal';
import { UserPuck } from './UserPuck';
import { useSatellite } from './useSatellite';
import { useUserLocation } from './useUserLocation';

export function MapScreen() {
  if (!prepareMapbox()) return <MissingTokenNotice />;
  return <IslandMap />;
}

const WEB = Platform.OS === 'web';

/** Space taken by the floating tab bar. */
const TAB_BAR = 84;
const CAROUSEL_HEIGHT = 112;
const TOUR_STOP_MS = 7000;
const TOUR_STOPS = 12;

/** Limits the map to one district or to the places of one challenge. */
type Area = { kind: 'district'; name: string } | { kind: 'challenge'; id: string; name: string; spotIds: string[] | null };

function IslandMap() {
  const insets = useSafeAreaInsets();
  const camera = useRef<Mapbox.Camera>(null);
  const carousel = useRef<SpotCarouselHandle>(null);
  const params = useLocalSearchParams<{ spot?: string; district?: string; challenge?: string }>();
  const { data: spots = [] } = useSpots();
  const { discoveredIds, dates, discover } = useMyDiscoveries();
  const { data: challenges } = useMyChallenges();
  const saved = useUserList('saved');
  const location = useUserLocation();
  const chosenStyle = usePrefs((s) => s.mapStyle);
  const satellite = useSatellite(chosenStyle === 'satellite');
  const mapStyle = chosenStyle === 'satellite' && satellite !== true ? 'standard' : chosenStyle;
  const lightMode = usePrefs((s) => s.lightMode);
  const orbitEnabled = usePrefs((s) => s.orbit);
  const setPref = usePrefs((s) => s.set);
  useEffect(() => {
    if (satellite !== false) return;
    toast('Satellite pictures are not available right now', 'cloud-offline-outline');
    setPref('mapStyle', 'standard');
  }, [satellite, setPref]);
  const [selected, setSelected] = useState<Spot | null>(null);
  const [celebrating, setCelebrating] = useState<{ spot: Spot; badges: Badge[]; district?: string; waiting: boolean } | null>(null);
  const [filter, setFilter] = useState<MapFilter>('all');
  const [freeOnly, setFreeOnly] = useState(false);
  const [area, setArea] = useState<Area | null>(null);
  // The card the carousel comes back to after a place is closed.
  const [lastSpotId, setLastSpotId] = useState<string>();
  const [view, setView] = useState({ zoom: zoomStep(MIN_ZOOM), center: ISLAND_OVERVIEW.centerCoordinate });
  const [touring, setTouring] = useState(false);
  // Only the cleared areas, without any places on top.
  const [searching, setSearching] = useState(false);
  const [placesHidden, setPlacesHidden] = useState(false);
  const { revealing, start: startReveal } = useReveal();

  // Keeps the live lighting and running challenges up to date while the app is open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const lightPreset = lightPresetFor(lightMode, new Date(now));

  const matches = useCallback(
    (s: Spot) => {
      if (freeOnly && s.entryFee !== 'free') return false;
      if (area?.kind === 'district' && s.region !== area.name) return false;
      if (area?.kind === 'challenge' && area.spotIds && !area.spotIds.includes(s.id)) return false;
      if (filter === 'all') return true;
      if (filter === 'saved') return saved.ids.has(s.id);
      if (filter === 'undiscovered') return !discoveredIds.has(s.id);
      return s.category === filter;
    },
    [filter, freeOnly, area, saved.ids, discoveredIds],
  );

  // Rounded to about 1 km, so the cards do not reshuffle under your finger while you walk.
  const hereLng = location.coordinate && Math.round(location.coordinate[0] * 100) / 100;
  const hereLat = location.coordinate && Math.round(location.coordinate[1] * 100) / 100;
  const carouselSpots = useMemo(() => {
    const list = spots.filter(matches);
    if (!hereLng || !hereLat) return list;
    return list
      .map((s) => ({ s, d: distanceMeters([hereLng, hereLat], s.coordinate) }))
      .sort((a, b) => a.d - b.d)
      .map((x) => x.s);
  }, [spots, matches, hereLng, hereLat]);

  // The closest spot you are standing at that you can unlock, or that still counts for a challenge.
  const here = location.coordinate;
  const nearby = useMemo(
    () =>
      here
        ? spots
            .filter(
              (s) =>
                isWithinUnlockRange(here, s.coordinate) &&
                (!discoveredIds.has(s.id) || challengesToScore(challenges ?? [], s.id, now).length > 0),
            )
            .sort((a, b) => distanceMeters(here, a.coordinate) - distanceMeters(here, b.coordinate))[0] ?? null
        : null,
    [here, spots, discoveredIds, challenges, now],
  );
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (nearby && announced.current !== nearby.id) {
      announced.current = nearby.id;
      haptics.warning();
    }
  }, [nearby]);

  // Colour on the map: a circle around each discovered place, and the whole district once it is complete.
  // The place being unlocked is drawn separately, so only its circle is recomputed while it grows.
  const radii = useMemo(() => revealRadii(spots), [spots]);
  const revealingId = revealing?.spotId;
  const revealed = useMemo(() => {
    const settled = new Set(discoveredIds);
    if (revealingId) settled.delete(revealingId);
    const complete = new Set(districtProgress(spots, settled).filter((d) => d.complete).map((d) => d.name));
    return buildRevealed(
      spots
        .filter((s) => settled.has(s.id))
        .map((s) => ({ center: s.coordinate, radiusM: radii.get(s.id) ?? MAX_REVEAL_RADIUS_M })),
      DISTRICTS.filter((d) => complete.has(d.name)).flatMap((d) => d.rings),
    );
  }, [spots, radii, discoveredIds, revealingId]);
  const cleared = useMemo(() => (placesHidden ? clearedPercent(revealed) : 0), [placesHidden, revealed]);
  const growing = useMemo(() => {
    const spot = revealing && spots.find((s) => s.id === revealing.spotId);
    return spot ? { center: spot.coordinate, radiusM: revealing.radiusM } : null;
  }, [revealing, spots]);

  // Pins that would overlap are grouped, so a tap always has one clear target. Pins far off screen are skipped.
  const selectedId = selected?.id;
  const groups = useMemo(() => {
    const reach = drawDistanceM(view.zoom);
    const shown = spots.filter(
      (s) => s.id === selectedId || (matches(s) && distanceMeters(view.center, s.coordinate) < reach),
    );
    return groupPins(shown, view.zoom, selectedId);
  }, [spots, matches, view, selectedId]);
  const onCameraChanged = useCallback((state: Mapbox.MapState) => {
    const zoom = zoomStep(state.properties.zoom);
    const [lng, lat] = state.properties.center;
    setView((v) =>
      v.zoom === zoom && distanceMeters(v.center, [lng, lat]) < drawDistanceM(zoom) / 4 ? v : { zoom, center: [lng, lat] },
    );
  }, []);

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

  const hidePlaces = useCallback(() => {
    setPlacesHidden(true);
    showIsland();
  }, [showIsland]);

  const select = useCallback(
    (spot: Spot) => {
      stopMotion();
      setPlacesHidden(false);
      haptics.light();
      setSelected(spot);
      setLastSpotId(spot.id);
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

  /** Closing a place stays in its neighbourhood instead of jumping back to the whole island. */
  const closeSpot = useCallback(() => {
    if (!selected) return;
    stopMotion();
    setSelected(null);
    camera.current?.setCamera({ ...previewCameraForSpot(selected), animationMode: 'easeTo' });
  }, [selected, stopMotion]);

  const openGroup = useCallback(
    (group: PinGroup) => {
      // Places at practically the same point never separate: open the first one.
      if (groupPins(group.spots, MAX_GROUP_ZOOM).length < 2) return select(group.spots[0]);
      stopMotion();
      haptics.light();
      setSelected(null);
      camera.current?.setCamera({
        centerCoordinate: group.center,
        zoomLevel: zoomToSplit(group, view.zoom),
        animationDuration: 900,
        animationMode: 'easeTo',
      });
    },
    [select, stopMotion, view.zoom],
  );

  const showArea = useCallback(
    (next: Area) => {
      stopMotion();
      setSelected(null);
      setPlacesHidden(false);
      setFilter('all');
      setFreeOnly(false);
      setLastSpotId(undefined);
      setArea(next);
      const ids = next.kind === 'challenge' ? next.spotIds : null;
      const bounds =
        next.kind === 'district'
          ? districtBounds(next.name)
          : boundsOf(spots.filter((s) => !ids || ids.includes(s.id)).map((s) => s.coordinate));
      camera.current?.setCamera({ ...cameraForBounds(bounds), animationMode: 'flyTo' });
    },
    [stopMotion, spots],
  );

  // Opened from elsewhere with ?spot=, ?district= or ?challenge= ("Show on map"). The parameter is
  // cleared once handled, so the same place can be opened again later.
  useEffect(() => {
    const spot = spots.find((s) => s.id === params.spot);
    const district = DISTRICTS.find((d) => d.name === params.district);
    const challenge = challenges?.find((c) => c.id === params.challenge);
    if (!spots.length || (!spot && !district && !challenge)) return;
    const t = setTimeout(() => {
      if (spot) select(spot);
      else if (district) showArea({ kind: 'district', name: district.name });
      else if (challenge) showArea({ kind: 'challenge', id: challenge.id, name: challenge.name, spotIds: challenge.spotIds });
      router.setParams({ spot: undefined, district: undefined, challenge: undefined });
    }, 400);
    return () => clearTimeout(t);
  }, [params.spot, params.district, params.challenge, spots, challenges, select, showArea]);

  const tour = useCallback(() => {
    if (touring) return stopMotion();
    const list = tourStops(carouselSpots.length ? carouselSpots : spots, TOUR_STOPS);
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
      else openLocationSettings();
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
        const known = discoveredIds.has(spot.id);
        const scoring = challengesToScore(challenges ?? [], spot.id);
        if (known && !scoring.length) return;
        stopMotion();
        // Start the reveal first so the new hole never flashes at full size before animating.
        if (!known) startReveal(spot.id, radii.get(spot.id) ?? MAX_REVEAL_RADIUS_M);
        // The database checks this position is within 200 m. Development builds can simulate being there.
        const here = location.coordinate;
        const at = here && isWithinUnlockRange(here, spot.coordinate) ? here : __DEV__ ? spot.coordinate : here ?? undefined;
        try {
          await discover(spot.id, at);
        } catch (e) {
          Alert.alert(known ? 'Could not check in' : 'Could not unlock this spot', e instanceof Error ? e.message : 'Please try again.');
          return;
        }
        haptics.success();
        if (scoring.length) toast(`Counted for ${scoring.map((c) => c.name).join(', ')}`, 'trophy');
        if (known) return;
        // Pull back so the colour visibly spreads across the surrounding area.
        camera.current?.setCamera({
          centerCoordinate: spot.coordinate,
          // Closer for places with a small reveal area, so the spreading colour stays visible.
          zoomLevel: Math.min(14.8, 12.6 + Math.log2(MAX_REVEAL_RADIUS_M / (radii.get(spot.id) ?? MAX_REVEAL_RADIUS_M))),
          pitch: 55,
          animationDuration: 1200,
          animationMode: 'easeTo',
        });
        // Badges that this discovery just completed.
        const before = computeBadges({ spots, discoveredIds, posts: 0, saved: 0 });
        const all = new Set(discoveredIds).add(spot.id);
        const after = computeBadges({ spots, discoveredIds: all, posts: 0, saved: 0 });
        const waiting = useSyncStore.getState().pending > 0;
        const finished = districtProgress(spots, all).some((d) => d.name === spot.region && d.complete);
        // First the colour spreads over the map, then the passport comes up over it.
        await new Promise((resolve) => setTimeout(resolve, REVEAL_DURATION_MS));
        setSelected(null);
        setCelebrating({
          spot,
          waiting,
          badges: after.filter((b, i) => b.earned && !before[i].earned),
          district: finished ? spot.region : undefined,
        });
    },
    [discover, discoveredIds, challenges, radii, startReveal, stopMotion, spots, location.coordinate],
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
  const tint =
    mapStyle === 'satellite'
      ? { color: '#14202a', opacity: 0.38 }
      : night
        ? { color: '#02060d', opacity: 0.35 }
        : { color: '#4a5866', opacity: 0.26 };
  // Without places the fog is the point, so it gets darker and the cleared parts stand out.
  const fog = placesHidden ? { ...tint, opacity: 0.55 } : tint;
  const water = mapStyle === 'satellite' ? SATELLITE_SEA : WATER_COLOR;
  // Wide windows show where the fog over the sea ends, so there the cover gets the colour of fogged water.
  const sea = WEB && mapStyle === 'standard' ? mixColors(water, fog.color, fog.opacity) : water;
  const tabSpace = Math.max(insets.bottom, 12) + TAB_BAR;

  return (
    <View style={styles.fill}>
      {/* A mouse never "touches" the map, so in browsers clicks and the wheel stop the camera too. */}
      <View
        nativeID="island-map"
        style={styles.fill}
        onTouchStart={stopIfMoving}
        {...(WEB ? { onPointerDown: stopIfMoving, onWheel: stopIfMoving } : null)}>
        <Mapbox.MapView
          // The browser map cannot take new settings while it changes style, so there it starts afresh.
          key={WEB ? mapStyle : 'map'}
          style={styles.fill}
          styleURL={STYLE_URLS[mapStyle]}
          scaleBarEnabled={false}
          logoPosition={{ bottom: tabSpace + 8, left: 16 }}
          attributionPosition={{ bottom: tabSpace + 8, right: 16 }}
          onDidFinishLoadingMap={() =>
            camera.current?.setCamera({ ...ISLAND_OVERVIEW, animationDuration: FLY_IN_DURATION_MS, animationMode: 'flyTo' })
          }
          onMapLoadingError={() => console.warn('[Mapbox] map failed to load')}
          onCameraChanged={onCameraChanged}
          onPress={closeSpot}>
          {/* Mapbox's own place icons are off: they look like our pins but do nothing when tapped. */}
          <Mapbox.StyleImport
            id="basemap"
            existing
            config={
              mapStyle === 'standard'
                ? { lightPreset, colorWater: WATER_COLOR, show3dObjects: true, showPointOfInterestLabels: false }
                : { lightPreset, showPointOfInterestLabels: false }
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
          <FogLayer revealed={revealed} growing={growing} color={fog.color} opacity={fog.opacity} />
          <WorldMask color={sea} />
          {location.permission === 'granted' ? <UserPuck coordinate={location.coordinate} /> : null}
          {(placesHidden ? [] : groups).map((g) => {
            const [spot] = g.spots;
            return g.spots.length > 1 ? (
              <MapMarker key={g.id} coordinate={g.center} allowOverlap allowOverlapWithPuck>
                <GroupPin
                  count={g.spots.length}
                  found={g.spots.filter((s) => discoveredIds.has(s.id)).length}
                  onPress={() => openGroup(g)}
                />
              </MapMarker>
            ) : (
              <MapMarker
                key={spot.id}
                coordinate={spot.coordinate}
                allowOverlap
                allowOverlapWithPuck
                anchor={PIN_ANCHOR}
                isSelected={spot.id === selectedId}>
                <SpotPin
                  spot={spot}
                  discovered={discoveredIds.has(spot.id)}
                  selected={spot.id === selectedId}
                  pending={spot.status === 'pending'}
                  onPress={() => select(spot)}
                />
              </MapMarker>
            );
          })}
          {selected ? (
            <MapMarker
              key={`label-${selected.id}`}
              coordinate={selected.coordinate}
              allowOverlap
              allowOverlapWithPuck
              anchor={LABEL_ANCHOR}
              pointerEvents="none">
              <SpotLabel name={selected.name} />
            </MapMarker>
          ) : null}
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
        freeOnly={freeOnly}
        onFreeOnly={setFreeOnly}
        area={area && { name: area.name, icon: area.kind === 'district' ? 'map-outline' : 'trophy-outline' }}
        onClearArea={() => {
          setArea(null);
          showIsland();
        }}
        resultCount={carouselSpots.length}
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
        placesHidden={placesHidden}
        onHidePlaces={hidePlaces}
        onSearching={setSearching}
        controlsBottom={tabSpace + CAROUSEL_HEIGHT + 16}
      />
      {!celebrating && !placesHidden ? <SyncStatus top={insets.top + (nearby ? 190 : 108)} /> : null}
      {nearby && !celebrating ? (
        <NearbyBanner spot={nearby} checkIn={discoveredIds.has(nearby.id)} top={insets.top + 110} onUnlock={() => unlock(nearby)} />
      ) : null}
      {placesHidden ? (
        <ClearedCard
          percent={cleared}
          discovered={discoveredIds.size}
          total={spots.length}
          bottom={tabSpace + 8}
          onShowPlaces={() => setPlacesHidden(false)}
        />
      ) : !selected && !searching ? (
        <SpotCarousel
          // A new list starts from its first card.
          key={`${filter}-${freeOnly}-${area?.name ?? ''}`}
          ref={carousel}
          initialId={lastSpotId}
          spots={carouselSpots}
          discoveredIds={discoveredIds}
          savedIds={saved.ids}
          userLocation={location.coordinate}
          bottom={tabSpace + 8}
          onFocus={(s) => {
            setLastSpotId(s.id);
            preview(s);
          }}
          onOpen={select}
        />
      ) : null}
      <SpotSheet
        spot={selected}
        userLocation={location.coordinate}
        locating={location.permission === 'granted'}
        scoresFor={selected ? challengesToScore(challenges ?? [], selected.id, now).map((c) => c.name) : []}
        onClose={closeSpot}
        onUnlock={unlock}
        onRequestLocation={() => (location.canAskAgain ? location.retry() : openLocationSettings())}
      />
      {celebrating ? (
        <UnlockCelebration
          key={celebrating.spot.id}
          spot={celebrating.spot}
          date={dates.get(celebrating.spot.id) ?? new Date(now).toISOString()}
          spots={spots}
          discoveredIds={discoveredIds}
          newBadges={celebrating.badges}
          district={celebrating.district}
          waiting={celebrating.waiting}
          bottom={tabSpace + 8}
          onShare={() => router.push({ pathname: '/share', params: { spot: celebrating.spot.id } })}
          onPost={() => {
            endCelebration();
            router.push({ pathname: '/new-post', params: { spot: celebrating.spot.id } });
          }}
          onDone={endCelebration}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
