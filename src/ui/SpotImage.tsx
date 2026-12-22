import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Spot } from '@/data/types';

import { PlaceArt } from './PlaceArt';

/** The picture of a place: a photo when there is one, otherwise a drawn scene for that kind of place. */
export function SpotImage({
  spot,
  height,
  radius = 20,
  shade = false,
  style,
}: {
  spot: Pick<Spot, 'id' | 'category'> & Pick<Partial<Spot>, 'photoUrls'>;
  height: number;
  radius?: number;
  /** Darken the bottom so white text on top stays readable. */
  shade?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const photo = spot.photoUrls?.[0];
  return (
    <View style={[{ height, borderRadius: radius, overflow: 'hidden' }, style]}>
      <PlaceArt id={spot.id} category={spot.category} />
      {photo ? (
        <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={350} cachePolicy="disk" recyclingKey={spot.id} />
      ) : null}
      {shade ? (
        <LinearGradient
          colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.36)', 'rgba(0,0,0,0.66)', 'rgba(0,0,0,0.8)']}
          locations={[0, 0.25, 0.6, 1]}
          style={[StyleSheet.absoluteFill, { top: '20%' }]}
          pointerEvents="none"
        />
      ) : null}
    </View>
  );
}
