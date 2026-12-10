import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Spot } from '@/data/types';
import { aerialImageUrl } from '@/lib/spotImage';

import { GradientImage } from './GradientImage';
import { Text } from './Text';

/**
 * Aerial photo of a spot with its category gradient underneath while it loads (or if offline).
 * `attribution` shows the required imagery credit; turn it on for large images.
 */
export function SpotImage({
  spot,
  height,
  width = 600,
  radius = 20,
  zoom,
  attribution = false,
  shade = false,
  style,
}: {
  spot: Pick<Spot, 'id' | 'coordinate' | 'gradient' | 'category'> & Pick<Partial<Spot>, 'photoUrls'>;
  height: number;
  /** Approximate rendered width, used to request the right image size. */
  width?: number;
  radius?: number;
  zoom?: number;
  attribution?: boolean;
  /** Darken the bottom so white text on top stays readable. */
  shade?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  // A real photo (from the person who added the spot) beats the aerial view.
  const photo = spot.photoUrls?.[0];
  const uri = photo ?? aerialImageUrl(spot.id, spot.coordinate, { width, height, zoom });
  return (
    <View style={[{ height, borderRadius: radius, overflow: 'hidden' }, style]}>
      <GradientImage colors={spot.gradient} category={spot.category} height={height} radius={0} />
      {uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={350}
          cachePolicy="disk"
          recyclingKey={spot.id}
        />
      ) : null}
      {shade ? (
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.6)']}
          style={[StyleSheet.absoluteFill, { top: '45%' }]}
          pointerEvents="none"
        />
      ) : null}
      {attribution && uri && !photo ? (
        <Text variant="caption" style={styles.credit}>
          © Mapbox © Maxar
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  credit: { position: 'absolute', right: 8, top: 6, fontSize: 9, lineHeight: 12, color: 'rgba(255,255,255,0.75)' },
});
