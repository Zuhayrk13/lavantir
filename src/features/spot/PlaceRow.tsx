import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import type { Spot } from '@/data/types';
import { CATEGORY_SINGULAR, FEE_LABEL } from '@/lib/categories';
import { SpotImage, Text, useTheme } from '@/ui';

/** One place in a list. `checked` turns it into a checkbox row. */
export function PlaceRow({
  spot,
  discovered,
  distance,
  checked,
  onPress,
}: {
  spot: Spot;
  discovered: boolean;
  distance?: string | null;
  checked?: boolean;
  onPress(): void;
}) {
  const theme = useTheme();
  const fee = spot.entryFee ?? 'unknown';
  const picking = checked !== undefined;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={picking ? 'checkbox' : 'button'}
      accessibilityState={picking ? { checked } : undefined}
      accessibilityLabel={`${spot.name}, ${FEE_LABEL[fee]}${discovered ? ', discovered' : ''}`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
        paddingHorizontal: 16,
        opacity: pressed ? 0.6 : 1,
      })}>
      <SpotImage spot={spot} height={52} width={52} radius={12} style={{ width: 52 }} zoom={15.6} />
      <View style={{ flex: 1 }}>
        <Text variant="heading" numberOfLines={1} style={{ fontSize: 15 }}>
          {spot.name}
        </Text>
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          {CATEGORY_SINGULAR[spot.category]}
          {distance ? ` · ${distance}` : ''} ·{' '}
          <Text variant="caption" color={fee === 'paid' ? 'accent' : 'textMuted'}>
            {FEE_LABEL[fee]}
          </Text>
        </Text>
      </View>
      <Ionicons
        name={picking ? (checked ? 'checkbox' : 'square-outline') : discovered ? 'checkmark-circle' : 'lock-closed-outline'}
        size={picking ? 24 : 20}
        color={(picking ? checked : discovered) ? theme.colors.primary : theme.colors.textMuted}
      />
    </Pressable>
  );
}
