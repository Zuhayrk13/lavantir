import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';

import type { LngLat } from '@/data/types';

export type LocationPermission = 'granted' | 'denied' | 'undetermined';

export function useUserLocation() {
  const [coordinate, setCoordinate] = useState<LngLat | null>(null);
  const [permission, setPermission] = useState<LocationPermission>('undetermined');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let sub: Location.LocationSubscription | undefined;
    let alive = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (!alive) return;
        setPermission(status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined');
        if (status !== 'granted') return;
        sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 10 },
          (pos) => alive && setCoordinate([pos.coords.longitude, pos.coords.latitude]),
        );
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

  /** Ask again (e.g. after the user enables location in settings). */
  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  return { coordinate, permission, retry };
}
