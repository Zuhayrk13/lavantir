import type { LngLat, Spot } from '@/data/types';

import { isWithinUnlockRange } from './geo';

export type UnlockState = 'discovered' | 'in-range' | 'too-far' | 'no-location';

export function getUnlockState(spot: Spot, user: LngLat | null, discoveredIds: Set<string>): UnlockState {
  if (discoveredIds.has(spot.id)) return 'discovered';
  if (!user) return 'no-location';
  return isWithinUnlockRange(user, spot.coordinate) ? 'in-range' : 'too-far';
}
