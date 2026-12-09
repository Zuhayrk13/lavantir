export function getMapboxToken(): string {
  return process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '';
}
