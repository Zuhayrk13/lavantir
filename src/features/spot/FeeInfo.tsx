import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { View } from 'react-native';

import type { EntryFee, Spot } from '@/data/types';
import { FEE_LABEL } from '@/lib/categories';
import { Chip, Text, useTheme } from '@/ui';

export const FEE_ICON: Record<EntryFee, ComponentProps<typeof Ionicons>['name']> = {
  free: 'happy-outline',
  paid: 'ticket-outline',
  unknown: 'help-circle-outline',
};

export function FeeChip({ spot }: { spot: Spot }) {
  const theme = useTheme();
  const fee = spot.entryFee ?? 'unknown';
  const color = fee === 'free' ? theme.colors.primary : fee === 'paid' ? theme.colors.accent : theme.colors.textMuted;
  return (
    <Chip
      label={FEE_LABEL[fee]}
      tone={fee === 'free' ? 'primary' : fee === 'paid' ? 'accent' : 'neutral'}
      icon={<Ionicons name={FEE_ICON[fee]} size={12} color={color} />}
    />
  );
}

/** Tells people before they travel that a place costs money, or that we are not sure. */
export function FeeNotice({ spot }: { spot: Spot }) {
  const theme = useTheme();
  const fee = spot.entryFee ?? 'unknown';
  if (fee === 'free' && !spot.feeNote) return null;
  // Some imported notes only repeat the title.
  const note = spot.feeNote?.replace(/^There may be an entry fee\.\s*(Check before you go\.)?$/, '');
  const color = fee === 'paid' ? theme.colors.accent : fee === 'free' ? theme.colors.primary : theme.colors.textMuted;
  return (
    <View
      accessibilityRole="text"
      style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: theme.radii.md, backgroundColor: `${color}1A` }}>
      <Ionicons name={FEE_ICON[fee]} size={18} color={color} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="heading" style={{ fontSize: 14, lineHeight: 18 }}>
          {fee === 'paid' ? 'This place has an entry fee' : fee === 'free' ? 'Free entry' : 'There may be an entry fee'}
        </Text>
        <Text variant="caption" color="textMuted">
          {note || 'Check the price and opening hours before you go.'}
        </Text>
      </View>
    </View>
  );
}
