import Ionicons from '@expo/vector-icons/Ionicons';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMyDiscoveries, useRestaurants } from '@/data/hooks';
import type { LngLat, Spot } from '@/data/types';
import { CATEGORY_SINGULAR, DIFFICULTY_LABEL, VISIT_TIME } from '@/lib/categories';
import { spotHref } from '@/lib/routes';
import { distanceMeters, formatDistance, isWithinUnlockRange, UNLOCK_RANGE_M } from '@/lib/geo';
import { getUnlockState, type UnlockState } from '@/lib/unlock';
import { FeeChip, FeeNotice } from '@/features/spot/FeeInfo';
import { SpotActions } from '@/features/spot/SpotActions';
import { Button, CATEGORY_ICONS, Chip, SpotImage, Text, useTheme } from '@/ui';

import { RestaurantRow } from './RestaurantRow';

const SNAP_POINTS = ['44%', '92%'];
/** Height reserved for the floating tab bar. */
const TAB_BAR_SPACE = 84;

const ACTION: Record<UnlockState, { title: string; disabled: boolean }> = {
  'in-range': { title: 'Unlock this spot', disabled: false },
  'too-far': { title: `Get within ${UNLOCK_RANGE_M} m to unlock`, disabled: true },
  'no-location': { title: 'Turn on location to unlock', disabled: false },
  discovered: { title: 'Discovered', disabled: true },
};

export function SpotSheet({
  spot,
  userLocation,
  locating,
  scoresFor,
  onClose,
  onUnlock,
  onRequestLocation,
}: {
  spot: Spot | null;
  userLocation: LngLat | null;
  /** Location is allowed, so a missing position just means the GPS is still searching. */
  locating: boolean;
  /** Names of running challenges where a visit still counts. */
  scoresFor: string[];
  onClose(): void;
  onUnlock(spot: Spot): void;
  onRequestLocation(): void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const ref = useRef<BottomSheet>(null);
  const { discoveredIds } = useMyDiscoveries();
  const { data: restaurants = [] } = useRestaurants(spot?.id);

  useEffect(() => {
    if (spot) ref.current?.snapToIndex(0);
    else ref.current?.close();
  }, [spot]);

  const state = spot ? getUnlockState(spot, userLocation, discoveredIds) : 'too-far';
  // A place you already know can still score in a challenge: you check in by being there.
  const checkIn = state === 'discovered' && scoresFor.length > 0;
  const canCheckIn = checkIn && !!spot && !!userLocation && isWithinUnlockRange(userLocation, spot.coordinate);
  const action = checkIn
    ? { title: canCheckIn ? 'Check in for your challenge' : `Get within ${UNLOCK_RANGE_M} m to check in`, disabled: !canCheckIn }
    : state === 'no-location' && locating
      ? { title: 'Finding your position…', disabled: true }
      : ACTION[state];
  const distance = spot && userLocation ? formatDistance(distanceMeters(userLocation, spot.coordinate)) : null;

  return (
    <BottomSheet
      ref={ref}
      index={-1}
      snapPoints={SNAP_POINTS}
      enablePanDownToClose
      bottomInset={Math.max(insets.bottom, 12) + TAB_BAR_SPACE - 12}
      onClose={onClose}
      backgroundStyle={{ backgroundColor: theme.colors.surface, borderRadius: 28 }}
      handleIndicatorStyle={{ backgroundColor: theme.colors.border, width: 44 }}>
      {spot ? (
        <BottomSheetScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 18, paddingBottom: 40 }}>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name={CATEGORY_ICONS[spot.category]} size={14} color={theme.colors.primary} />
              <Text variant="label" color="primary">
                {CATEGORY_SINGULAR[spot.category]} · {spot.region}
              </Text>
            </View>
            <Text variant="title" style={{ fontSize: 26, lineHeight: 31 }} numberOfLines={2}>
              {spot.name}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Chip label={DIFFICULTY_LABEL[spot.difficulty]} tone="primary" />
              <Chip label={VISIT_TIME[spot.difficulty]} icon={<Ionicons name="time-outline" size={12} color={theme.colors.textMuted} />} />
              <FeeChip spot={spot} />
              {distance ? (
                <Chip label={`${distance} away`} icon={<Ionicons name="navigate-outline" size={12} color={theme.colors.textMuted} />} />
              ) : null}
            </View>
          </View>

          <FeeNotice spot={spot} />
          {scoresFor.length > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="trophy-outline" size={16} color={theme.colors.primary} />
              <Text variant="caption" color="primary" style={{ flex: 1 }}>
                Counts for {scoresFor.join(', ')}
              </Text>
            </View>
          ) : null}

          <Button
            title={action.title}
            disabled={action.disabled}
            onPress={() => (state === 'no-location' ? onRequestLocation() : onUnlock(spot))}
            icon={
              state === 'in-range' || canCheckIn ? (
                <Ionicons name="sparkles" size={18} color={theme.colors.onPrimary} />
              ) : state === 'discovered' ? (
                <Ionicons name="checkmark-circle" size={18} color={theme.colors.text} />
              ) : undefined
            }
          />
          {__DEV__ && (state !== 'discovered' || checkIn) ? (
            <Button title="Simulate being here (dev)" variant="ghost" onPress={() => onUnlock(spot)} />
          ) : null}

          <SpotActions
            spot={spot}
            extra={{ icon: 'expand-outline', label: 'Details', onPress: () => router.push(spotHref(spot.id)) }}
          />

          <SpotImage spot={spot} height={210} width={600} attribution shade />
          <Text>{spot.description}</Text>

          {restaurants.length > 0 ? (
            <View style={{ gap: 4 }}>
              <Text variant="label" color="textMuted">
                Hidden gems nearby
              </Text>
              <Text variant="caption" color="textMuted">
                Small local places to try instead of the big chains.
              </Text>
              {restaurants.map((r) => (
                <RestaurantRow
                  key={r.id}
                  restaurant={r}
                  distance={`${formatDistance(distanceMeters(spot.coordinate, r.coordinate))} from the spot`}
                />
              ))}
            </View>
          ) : null}

          <Button
            title="Open full page"
            variant="secondary"
            onPress={() => router.push(spotHref(spot.id))}
            icon={<Ionicons name="arrow-forward" size={18} color={theme.colors.text} />}
          />
        </BottomSheetScrollView>
      ) : null}
    </BottomSheet>
  );
}
