import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { LngLat } from '@/data/types';

export type LocationPermission = 'granted' | 'denied' | 'undetermined';

export function useUserLocation() {
  const [coordinate, setCoordinate] = useState<LngLat | null>(null);
  const [permission, setPermission] = useState<LocationPermission>('undetermined');
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [attempt, setAttempt] = useState(0);

  /** Ask again (e.g. after the user enables location in settings). */
  const retry = useCallback(() => setAttempt((a) => a + 1), []);

  // The user may grant access in Settings and come back: check again whenever the app returns.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') retry();
    });
    return () => sub.remove();
  }, [retry]);

  useEffect(() => {
    let sub: Location.LocationSubscription | undefined;
    let alive = true;
    (async () => {
      try {
        const res = await Location.requestForegroundPermissionsAsync();
        if (!alive) return;
        setCanAskAgain(res.canAskAgain);
        setPermission(res.status === 'granted' ? 'granted' : res.status === 'denied' ? 'denied' : 'undetermined');
        if (res.status !== 'granted') return;
        const started = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 10 },
          (pos) => alive && setCoordinate([pos.coords.longitude, pos.coords.latitude]),
        );
        if (!alive) return started.remove();
        sub = started;
      } catch {
        // Location services off or unavailable: the map still works, unlocking does not.
        if (alive) setCoordinate(null);
      }
    })();
    return () => {
      alive = false;
      sub?.remove();
    };
  }, [attempt]);

  return { coordinate, permission, canAskAgain, retry };
}
