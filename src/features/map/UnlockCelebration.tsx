import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import type { ComponentProps } from 'react';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Spot } from '@/data/types';
import type { Badge } from '@/lib/badges';
import { Confetti, Text, useTheme } from '@/ui';

export function UnlockCelebration({
  spot,
  discovered,
  total,
  newBadges = [],
  district,
  onDone,
}: {
  spot: Spot;
  discovered: number;
  total: number;
  /** Badges this discovery just earned. */
  newBadges?: Badge[];
  /** The district this discovery finished. */
  district?: string;
  onDone(): void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const long = newBadges.length > 0 || !!district;
  useEffect(() => {
    const t = setTimeout(onDone, long ? 4600 : 3000);
    return () => clearTimeout(t);
  }, [spot.id, onDone, long]);

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 72, alignItems: 'center' }]}>
      <Confetti />
      <Animated.View entering={ZoomIn.springify().damping(14)} exiting={FadeOut.duration(250)} style={{ gap: 10, alignItems: 'center' }}>
        <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel="Dismiss">
          <BlurView
            intensity={90}
            tint={theme.dark ? 'dark' : 'light'}
            style={[styles.card, { borderColor: theme.colors.border }]}>
            <View style={[styles.badge, { backgroundColor: spot.gradient[0] }]}>
              <Ionicons name="sparkles" size={22} color="#fff" />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text variant="label" color="primary">
                New discovery
              </Text>
              <Text variant="heading" numberOfLines={1}>
                You discovered {spot.name}
              </Text>
              <Text variant="caption" color="textMuted">
                {discovered} of {total} spots
              </Text>
            </View>
          </BlurView>
        </Pressable>
        {district ? (
          <Animated.View entering={FadeIn.delay(500).springify()}>
            <BlurView intensity={90} tint={theme.dark ? 'dark' : 'light'} style={[styles.badgeCard, { borderColor: theme.colors.primary }]}>
              <View style={[styles.medal, { backgroundColor: theme.colors.primary }]}>
                <Ionicons name="map" size={16} color={theme.colors.onPrimary} />
              </View>
              <Text variant="caption">{district} is 100% complete</Text>
            </BlurView>
          </Animated.View>
        ) : null}
        {newBadges.map((b, i) => (
          <Animated.View key={b.id} entering={FadeIn.delay(700 + i * 300).springify()}>
            <BlurView intensity={90} tint={theme.dark ? 'dark' : 'light'} style={[styles.badgeCard, { borderColor: b.color }]}>
              <View style={[styles.medal, { backgroundColor: b.color }]}>
                <Ionicons name={b.icon as ComponentProps<typeof Ionicons>['name']} size={16} color="#fff" />
              </View>
              <Text variant="caption">
                Badge unlocked: <Text variant="caption" style={{ fontFamily: theme.type.heading.fontFamily }}>{b.title}</Text>
              </Text>
            </BlurView>
          </Animated.View>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 360,
  },
  badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  badgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 16,
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: 1.5,
  },
  medal: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
