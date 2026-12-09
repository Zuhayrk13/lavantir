import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import type { SpotCategory } from '@/data/types';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const CATEGORY_ICONS: Record<SpotCategory, IconName> = {
  waterfall: 'water',
  beach: 'sunny',
  viewpoint: 'eye',
  hike: 'trail-sign',
  nature: 'leaf',
  heritage: 'library',
};

/** Placeholder imagery until licensed photos exist. */
export function GradientImage({
  colors,
  category,
  height,
  radius = 20,
  style,
}: {
  colors: [string, string];
  category: SpotCategory;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.box, { height, borderRadius: radius }, style]}>
      <Ionicons name={CATEGORY_ICONS[category]} size={Math.min(height * 0.4, 72)} color="rgba(255,255,255,0.55)" />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
