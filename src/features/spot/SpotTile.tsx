import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Spot } from '@/data/types';
import { CATEGORY_SINGULAR } from '@/lib/categories';
import { spotHref } from '@/lib/routes';
import { palette, SpotImage, Text } from '@/ui';

/** Photo tile with the spot name on it. Opens the spot page. */
export function SpotTile({
  spot,
  width,
  height = 150,
  discovered,
  subtitle,
}: {
  spot: Spot;
  width: number;
  height?: number;
  discovered?: boolean;
  subtitle?: string;
}) {
  return (
    <Pressable
      onPress={() => router.push(spotHref(spot.id))}
      accessibilityRole="button"
      accessibilityLabel={spot.name}
      style={({ pressed }) => ({ width, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <SpotImage spot={spot} height={height} width={width} radius={20} shade zoom={15.4} />
      <View style={styles.overlay} pointerEvents="none">
        {discovered !== undefined ? (
          <View style={[styles.badge, { backgroundColor: discovered ? palette.lagoonDeep : 'rgba(0,0,0,0.45)' }]}>
            <Ionicons name={discovered ? 'checkmark' : 'lock-closed'} size={11} color={palette.white} />
          </View>
        ) : null}
        <View style={{ flex: 1 }} />
        <Text variant="label" style={{ color: 'rgba(255,255,255,0.95)', fontSize: 10, lineHeight: 12 }}>
          {subtitle ?? CATEGORY_SINGULAR[spot.category]}
        </Text>
        <Text variant="heading" numberOfLines={3} style={{ color: palette.white, fontSize: 15, lineHeight: 19 }}>
          {spot.name}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, padding: 12, gap: 2 },
  badge: {
    alignSelf: 'flex-end',
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
