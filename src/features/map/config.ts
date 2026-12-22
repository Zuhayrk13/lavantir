import Mapbox from '@rnmapbox/maps';

let applied = false;

/** Call before drawing any map: pages can be opened directly, without the main map first. False without a token. */
export function prepareMapbox(): boolean {
  const token = getMapboxToken();
  if (!token) return false;
  if (applied) return true;
  applied = true;
  Mapbox.setAccessToken(token);
  if (__DEV__) {
    // Surface native Mapbox errors (bad token, failed tiles, style errors) in the Metro log.
    Mapbox.Logger.setLogCallback((log) => {
      if (log.level === 'error') console.warn(`[Mapbox ${log.level}] ${log.tag ?? ''} ${log.message}`);
      return true;
    });
  }
  return true;
}

export function getMapboxToken(): string {
  return process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '';
}
