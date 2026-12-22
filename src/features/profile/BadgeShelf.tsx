import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import type { Badge } from '@/lib/badges';
import { haptics } from '@/lib/haptics';
import { Card, darkEnoughForWhite, Text, useTheme } from '@/ui';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Horizontal row of badge medals. Tap one to see what it takes. */
export function BadgeShelf({ badges }: { badges: Badge[] }) {
  const theme = useTheme();
  const [open, setOpen] = useState<Badge | null>(null);
  const earned = badges.filter((b) => b.earned).length;
  // Earned first, then the ones closest to being earned.
  const ordered = [...badges].sort(
    (a, b) => Number(b.earned) - Number(a.earned) || b.current / b.target - a.current / a.target,
  );

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="label" color="textMuted">
          Badges
        </Text>
        <Text variant="caption" color="textMuted">
          {earned}/{badges.length}
        </Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }}
        contentContainerStyle={{ gap: 14, paddingHorizontal: 20 }}>
        {ordered.map((b) => (
          <Pressable
            key={b.id}
            onPress={() => {
              haptics.select();
              setOpen(open?.id === b.id ? null : b);
            }}
            style={{ width: 74, alignItems: 'center', gap: 6 }}
            accessibilityRole="button"
            accessibilityLabel={`${b.title}${b.earned ? ', earned' : `, ${b.current} of ${b.target}`}`}>
            <View
              style={[
                styles.medal,
                b.earned
                  ? { backgroundColor: darkEnoughForWhite(b.color, 3.2), borderColor: `${b.color}55` }
                  : { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
                open?.id === b.id && { transform: [{ scale: 1.08 }] },
              ]}>
              <Ionicons name={b.icon as IconName} size={26} color={b.earned ? '#fff' : theme.colors.textMuted} />
              {!b.earned ? (
                <View style={[styles.progressTrack, { backgroundColor: theme.colors.border }]}>
                  <View style={[styles.progressFill, { width: `${(b.current / b.target) * 100}%`, backgroundColor: b.color }]} />
                </View>
              ) : null}
            </View>
            <Text variant="caption" numberOfLines={2} style={{ fontSize: 11, lineHeight: 14, textAlign: 'center' }} color={b.earned ? 'text' : 'textMuted'}>
              {b.title}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {open ? (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Ionicons name={open.icon as IconName} size={22} color={open.color} />
            <View style={{ flex: 1 }}>
              <Text variant="heading" style={{ fontSize: 15 }}>
                {open.title}
              </Text>
              <Text variant="caption" color="textMuted">
                {open.description} · {open.earned ? 'Earned' : `${open.current}/${open.target}`}
              </Text>
            </View>
          </Card>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  medal: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    overflow: 'hidden',
  },
  progressTrack: { position: 'absolute', bottom: 8, width: 30, height: 4, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2 },
});
