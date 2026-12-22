import * as Location from 'expo-location';
import { useCallback, useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { create } from 'zustand';

import type { LngLat } from '@/data/types';

export type LocationPermission = 'granted' | 'denied' | 'undetermined';

type LocationState = { coordinate: LngLat | null; permission: LocationPermission; canAskAgain: boolean };
const INITIAL: LocationState = { coordinate: null, permission: 'undetermined', canAskAgain: true };

/** One position for the whole app, so screens do not each run the GPS. */
const useLocationStore = create<LocationState>(() => INITIAL);

const HIGH: Location.LocationOptions = { accuracy: Location.Accuracy.High, distanceInterval: 10 };
// In browsers the library passes these on as they are, and only this one switches the GPS on.
const WATCH = Platform.OS === 'web' ? { ...HIGH, enableHighAccuracy: true, maximumAge: 5000 } : HIGH;

let screens = 0;
let watching: Location.LocationSubscription | null = null;
/** Goes up whenever watching starts or stops, so an answer that comes too late is ignored. */
let turn = 0;
let appListener: { remove(): void } | null = null;

function stop() {
  turn++;
  watching?.remove();
  watching = null;
}

/** `ask`: may show the system question. Otherwise it only looks at what was already decided. */
async function start(ask: boolean) {
  if (watching) return;
  const mine = ++turn;
  try {
    let res = await Location.getForegroundPermissionsAsync();
    if (ask && res.status !== 'granted' && res.canAskAgain) res = await Location.requestForegroundPermissionsAsync();
    if (mine !== turn) return;
    const permission = res.status === 'granted' ? 'granted' : res.status === 'denied' ? 'denied' : 'undetermined';
    // Browsers claim they can ask again, but after a no they silently refuse.
    const canAskAgain = Platform.OS === 'web' ? permission !== 'denied' : res.canAskAgain;
    useLocationStore.setState({ permission, canAskAgain });
    if (permission !== 'granted') return;
    const sub = await Location.watchPositionAsync(
      WATCH,
      (pos) => useLocationStore.setState({ coordinate: [pos.coords.longitude, pos.coords.latitude] }),
    );
    if (mine !== turn) return sub.remove();
    watching = sub;
  } catch {
    // Location services off or unavailable: the map still works, unlocking does not.
    if (mine === turn) useLocationStore.setState({ coordinate: null });
  }
}

function enter() {
  if (screens++ > 0) return;
  void start(true);
  appListener = AppState.addEventListener('change', (state) => {
    // Coming back only checks: the user may have changed it in Settings. Asking again here would show the
    // question twice, because closing that question also brings the app "back".
    if (state === 'active') void start(false);
    else if (state === 'background') stop();
  });
}

function leave() {
  if (--screens > 0) return;
  appListener?.remove();
  appListener = null;
  stop();
}

/** For tests. */
export function resetUserLocation() {
  screens = 0;
  stop();
  useLocationStore.setState(INITIAL);
}

export function useUserLocation() {
  const state = useLocationStore();
  useEffect(() => {
    enter();
    return leave;
  }, []);
  /** Ask again, from a button. */
  const retry = useCallback(() => void start(true), []);
  return { ...state, retry };
}
