import Ionicons from '@expo/vector-icons/Ionicons';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMyDiscoveries, useRestaurants } from '@/data/hooks';
import type { LngLat, Spot } from '@/data/types';
import { distanceMeters, formatDistance, UNLOCK_RANGE_M } from '@/lib/geo';
import { getUnlockState, type UnlockState } from '@/lib/unlock';
import { Button, Chip, GradientImage, Text, useTheme } from '@/ui';

import { RestaurantRow } from './RestaurantRow';

const SNAP_POINTS = ['36%', '90%'];
/** Height reserved for the floating tab bar. */
const TAB_BAR_SPACE = 84;

const ACTION: Record<UnlockState, { title: string; disabled: boolean }> = {
  'in-range': { title: 'Unlock this spot', disabled: false },
  'too-far': { title: `Get within ${UNLOCK_RANGE_M} m to unlock`, disabled: true },
  'no-location': { title: 'Turn on location to unlock', disabled: false },
  discovered: { title: 'Discovered ✓', disabled: true },
};

const DIFFICULTY_LABEL = { easy: 'Easy', moderate: 'Moderate', hard: 'Hard' } as const;

export function SpotSheet({
  spot,
  userLocation,
  onClose,
  onUnlock,
  onRequestLocation,
}: {
  spot: Spot | null;
  userLocation: LngLat | null;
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
  const action = ACTION[state];
  const distance = spot && userLocation ? formatDistance(distanceMeters(userLocation, spot.coordinate)) : '—';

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
        <BottomSheetScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 16, paddingBottom: 40 }}>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <GradientImage colors={spot.gradient} category={spot.category} height={86} radius={18} style={{ width: 86 }} />
            <View style={{ flex: 1, gap: 6, justifyContent: 'center' }}>
              <Text variant="title" style={{ fontSize: 22, lineHeight: 26 }} numberOfLines={2}>
                {spot.name}
              </Text>
              <Text variant="caption" color="textMuted">
                {spot.region} · {distance} away
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Chip label={DIFFICULTY_LABEL[spot.difficulty]} tone="primary" />
                <Chip
                  label={`${restaurants.length} hidden gems nearby`}
                  icon={<Ionicons name="restaurant" size={12} color={theme.colors.textMuted} />}
                />
              </View>
            </View>
          </View>

          <Button
            title={action.title}
            disabled={action.disabled}
            onPress={() => (state === 'no-location' ? onRequestLocation() : onUnlock(spot))}
            icon={state === 'in-range' ? <Ionicons name="sparkles" size={18} color={theme.colors.onPrimary} /> : undefined}
          />
          {__DEV__ && state !== 'discovered' ? (
            <Button title="Simulate being here (dev)" variant="ghost" onPress={() => onUnlock(spot)} />
          ) : null}

          <GradientImage colors={spot.gradient} category={spot.category} height={200} />
          <Text>{spot.description}</Text>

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
        </BottomSheetScrollView>
      ) : null}
    </BottomSheet>
  );
}
