import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import type { Spot } from '@/data/types';
import { IslandMap } from '@/features/island/IslandMap';
import { PAPER, PAPER_TEXT, Stamp } from '@/features/island/Stamp';
import { explorerLevel, type Badge } from '@/lib/badges';
import { haptics } from '@/lib/haptics';
import { Button, Confetti, palette, Text } from '@/ui';
import { FLOATING } from '@/ui/layout';

const STAMP = 148;
/** The card is in place before the stamp comes down on it. */
const STAMP_AT_MS = 650;
const STAMP_MS = 260;

/** What the next goal is after this discovery, in one line. */
export function nextGoal(discovered: number): string {
  const { title, next } = explorerLevel(discovered);
  if (explorerLevel(discovered - 1).title !== title) return `Level up! You are now: ${title}`;
  if (next == null) return title;
  const left = next - discovered;
  return `${left} more ${left === 1 ? 'place' : 'places'} to become ${explorerLevel(next).title}`;
}

/** Your passport gets its stamp: the moment the whole trip was for. It waits for you, nothing disappears by itself. */
export function UnlockCelebration({
  spot,
  date,
  spots,
  discoveredIds,
  newBadges = [],
  district,
  waiting = false,
  bottom,
  onShare,
  onPost,
  onDone,
}: {
  spot: Spot;
  date: string;
  spots: Spot[];
  discoveredIds: Set<string>;
  /** Badges this discovery just earned. */
  newBadges?: Badge[];
  /** The district this discovery finished. */
  district?: string;
  /** Made without signal: it counts, and is sent later. */
  waiting?: boolean;
  bottom: number;
  onShare(): void;
  onPost(): void;
  onDone(): void;
}) {
  const press = useSharedValue(0);
  useEffect(() => {
    press.set(withDelay(STAMP_AT_MS, withTiming(1, { duration: STAMP_MS, easing: Easing.in(Easing.cubic) })));
    const t = setTimeout(haptics.stamp, STAMP_AT_MS + STAMP_MS);
    return () => clearTimeout(t);
  }, [press]);
  const stampStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, press.value * 3), transform: [{ scale: 2.4 - 1.4 * press.value }] }));

  return (
    <View style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end', paddingBottom: bottom, paddingHorizontal: 16 }]}>
      <Animated.View entering={FadeIn.duration(500)} exiting={FadeOut.duration(200)} style={[StyleSheet.absoluteFill, styles.dim]}>
        <Pressable style={{ flex: 1 }} onPress={onDone} accessibilityLabel="Close" />
      </Animated.View>
      <Confetti />
      <Animated.View entering={FadeInDown.springify().damping(17).stiffness(140)} exiting={FadeOutDown.duration(220)} style={[styles.card, FLOATING]}>
        <View style={styles.top}>
          <View style={{ width: STAMP, height: STAMP }}>
            <Animated.View style={stampStyle}>
              <Stamp spot={spot} date={date} size={STAMP} />
            </Animated.View>
          </View>
          <IslandMap spots={spots} discoveredIds={discoveredIds} width={128} highlight={spot.id} colors={{ land: '#DDD2BD', border: '#C8BBA2' }} />
        </View>
        <View style={{ gap: 4 }}>
          <Text variant="label" style={{ color: palette.lagoonDeep }}>
            Place {discoveredIds.size} of {spots.length}
          </Text>
          <Text variant="title" numberOfLines={2} style={{ color: PAPER_TEXT }} accessibilityRole="header">
            {spot.name}
          </Text>
          <Text style={{ color: PAPER_TEXT, opacity: 0.8 }}>
            {waiting ? 'Saved on your phone. It is sent when you have signal.' : nextGoal(discoveredIds.size)}
          </Text>
        </View>
        {district || newBadges.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {district ? <Medal icon="map" color={palette.lagoonDeep} label={`${district} complete`} delay={1100} /> : null}
            {newBadges.map((b, i) => (
              <Medal key={b.id} icon={b.icon as ComponentProps<typeof Ionicons>['name']} color={b.color} label={b.title} delay={1250 + i * 150} />
            ))}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Post a photo" variant="onImage" onPress={onPost} style={styles.primary} icon={<Ionicons name="camera" size={18} color={palette.white} />} />
          <Pressable onPress={onShare} accessibilityRole="button" accessibilityLabel="Share your island" style={({ pressed }) => [styles.round, pressed && { opacity: 0.6 }]}>
            <Ionicons name="share-outline" size={22} color={PAPER_TEXT} />
          </Pressable>
          <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel="Keep exploring" style={({ pressed }) => [styles.round, pressed && { opacity: 0.6 }]}>
            <Ionicons name="checkmark" size={24} color={PAPER_TEXT} />
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

function Medal({ icon, color, label, delay }: { icon: ComponentProps<typeof Ionicons>['name']; color: string; label: string; delay: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify()} style={[styles.medal, { backgroundColor: color }]}>
      <Ionicons name={icon} size={14} color={palette.white} />
      <Text variant="caption" style={{ color: palette.white }}>
        {label}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dim: { backgroundColor: 'rgba(3,18,18,0.45)' },
  card: { backgroundColor: PAPER, borderRadius: 28, padding: 20, gap: 16 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  medal: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  // The card is paper in light and dark mode, so its colours do not follow the theme.
  primary: { flex: 1, backgroundColor: palette.lagoonDeep, borderWidth: 0 },
  round: { width: 54, height: 54, borderRadius: 27, borderWidth: 1.5, borderColor: '#CDBFA6', alignItems: 'center', justifyContent: 'center' },
});
