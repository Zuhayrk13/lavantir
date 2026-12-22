import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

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
