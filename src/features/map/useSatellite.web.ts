import { useEffect, useState } from 'react';

import { getMapboxToken } from './config';

let answer: Promise<boolean> | null = null;

/** Asks for one small satellite picture of Mauritius. Without them the browser map would stay white. */
function check(): Promise<boolean> {
  answer ??= fetch(`https://api.mapbox.com/v4/mapbox.satellite/10/675/570.webp?access_token=${getMapboxToken()}`).then(
    (r) => r.ok,
    () => true, // No connection says nothing about satellite pictures.
  );
  return answer;
}

/** Whether satellite pictures can be shown; null while finding out. Only asks when they are `wanted`. */
export function useSatellite(wanted: boolean): boolean | null {
  const [available, setAvailable] = useState<boolean | null>(null);
  useEffect(() => {
    if (!wanted) return;
    let alive = true;
    void check().then((ok) => alive && setAvailable(ok));
    return () => {
      alive = false;
    };
  }, [wanted]);
  return available;
}
