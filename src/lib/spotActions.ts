import { Linking } from 'react-native';

import type { Spot } from '@/data/types';

import { shareText } from './shareText';

/** Opens turn-by-turn directions in Google Maps (app if installed, otherwise the browser). */
export function openDirections(spot: Pick<Spot, 'coordinate' | 'name'>) {
  const [lng, lat] = spot.coordinate;
  return Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`);
}

export function shareSpot(spot: Pick<Spot, 'name' | 'region' | 'coordinate'>) {
  const [lng, lat] = spot.coordinate;
  return shareText(
    `${spot.name} (${spot.region}) on Laventir: discover Mauritius one spot at a time.\nhttps://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
  );
}
