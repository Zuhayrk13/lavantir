import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import type { Restaurant } from '@/data/types';
import { Chip, Text, useTheme } from '@/ui';

export function RestaurantRow({ restaurant, distance }: { restaurant: Restaurant; distance: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 12 }}>
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 14,
          backgroundColor: `${theme.colors.accent}1F`,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Ionicons name="restaurant" size={20} color={theme.colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Text variant="heading" style={{ fontSize: 15 }}>
            {restaurant.name}
          </Text>
          {restaurant.isSample ? <Chip label="Sample" /> : null}
          {restaurant.status === 'pending' ? <Chip label="Waiting for approval" tone="accent" /> : null}
        </View>
        <Text variant="caption" color="textMuted">
          {restaurant.cuisine} · {'Rs'.repeat(restaurant.priceLevel)} · {distance}
        </Text>
        <Text variant="body" style={{ fontSize: 14 }}>
          {restaurant.note}
        </Text>
      </View>
    </View>
  );
}
