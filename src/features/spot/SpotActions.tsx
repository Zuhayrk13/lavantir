import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useUserList } from '@/data/hooks';
import type { Spot } from '@/data/types';
import { haptics } from '@/lib/haptics';
import { openDirections, shareSpot } from '@/lib/spotActions';
import { Text, toast, useTheme } from '@/ui';

type IconName = ComponentProps<typeof Ionicons>['name'];

function Action({ icon, label, onPress, active }: { icon: IconName; label: string; onPress(): void; active?: boolean }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
      <View
        style={[
          styles.circle,
          { backgroundColor: active ? `${theme.colors.accent}22` : `${theme.colors.primary}14` },
        ]}>
        <Ionicons name={icon} size={20} color={active ? theme.colors.accent : theme.colors.primary} />
      </View>
      <Text variant="caption" style={{ fontSize: 12 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Directions · Save · Share (+ optional extra action), used on the map sheet and the spot page. */
export function SpotActions({ spot, extra }: { spot: Spot; extra?: { icon: IconName; label: string; onPress(): void } }) {
  const saved = useUserList('saved');
  const isSaved = saved.ids.has(spot.id);
  return (
    <View style={styles.row}>
      <Action icon="navigate" label="Directions" onPress={() => openDirections(spot)} />
      <Action
        icon={isSaved ? 'bookmark' : 'bookmark-outline'}
        label={isSaved ? 'Saved' : 'Save'}
        active={isSaved}
        onPress={() => {
          haptics.light();
          saved.toggle(spot.id);
          toast(isSaved ? 'Removed from saved' : 'Saved for later', isSaved ? 'bookmark-outline' : 'bookmark');
        }}
      />
      <Action icon="share-outline" label="Share" onPress={() => shareSpot(spot)} />
      {extra ? <Action icon={extra.icon} label={extra.label} onPress={extra.onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-around' },
  action: { alignItems: 'center', gap: 6, minWidth: 64 },
  circle: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
