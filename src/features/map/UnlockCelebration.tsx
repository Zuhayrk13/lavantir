import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Spot } from '@/data/types';
import { Text, useTheme } from '@/ui';

export function UnlockCelebration({
  spot,
  discovered,
  total,
  onDone,
}: {
  spot: Spot;
  discovered: number;
  total: number;
  onDone(): void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const t = setTimeout(onDone, 2500);
    return () => clearTimeout(t);
  }, [spot.id, onDone]);

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 72, alignItems: 'center' }]}>
      <Animated.View entering={ZoomIn.springify().damping(14)} exiting={FadeOut.duration(250)}>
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
});
