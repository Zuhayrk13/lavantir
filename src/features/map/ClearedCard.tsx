import { BlurView } from 'expo-blur';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { Button, ProgressBar, Text, useTheme } from '@/ui';
import { CENTERED } from '@/ui/layout';

/** Shown while the places are hidden: how much of the island has its colour back. */
export function ClearedCard({
  percent,
  discovered,
  total,
  bottom,
  onShowPlaces,
}: {
  percent: number;
  discovered: number;
  total: number;
  bottom: number;
  onShowPlaces(): void;
}) {
  const theme = useTheme();
  // Early on every bit counts, so small numbers keep a decimal. 100% is only for a finished island.
  const shown = percent > 0 && percent < 0.1 ? '<0.1' : percent < 10 ? String(Math.floor(percent * 10) / 10) : String(Math.floor(percent));
  return (
    <Animated.View entering={FadeInDown.duration(250)} exiting={FadeOutDown.duration(160)} style={[styles.wrap, { bottom }]}>
      <BlurView intensity={90} tint={theme.dark ? 'dark' : 'light'} style={[styles.card, { borderColor: theme.colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text variant="heading">{shown}% of the island cleared</Text>
            <Text variant="caption" color="textMuted">
              {discovered} of {total} places discovered
            </Text>
          </View>
          <Button title="Show places" onPress={onShowPlaces} />
        </View>
        <ProgressBar value={percent} total={100} />
      </BlurView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, ...CENTERED },
  card: { gap: 12, padding: 14, borderRadius: 22, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
});
