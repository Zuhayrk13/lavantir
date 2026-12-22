import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';

import { darkEnoughForWhite, Glass, Text, useTheme } from '@/ui';
import { FLOATING } from '@/ui/layout';

type IconName = ComponentProps<typeof Ionicons>['name'];

const TABS: Record<string, { label: string; icon: IconName; active: IconName }> = {
  index: { label: 'Map', icon: 'map-outline', active: 'map' },
  feed: { label: 'Feed', icon: 'images-outline', active: 'images' },
  leaderboard: { label: 'Ranks', icon: 'trophy-outline', active: 'trophy' },
  profile: { label: 'Me', icon: 'person-circle-outline', active: 'person-circle' },
};

function TabItem({ name, focused, onPress }: { name: string; focused: boolean; onPress(): void }) {
  const theme = useTheme();
  const tab = TABS[name] ?? { label: name, icon: 'ellipse-outline', active: 'ellipse' };
  const pill = useAnimatedStyle(() => ({
    opacity: withTiming(focused ? 1 : 0, { duration: 180 }),
    transform: [{ scale: withSpring(focused ? 1 : 0.6, { mass: 1, damping: 16, stiffness: 220 }) }],
  }));
  const color = !focused ? theme.colors.textMuted : theme.dark ? theme.colors.primary : darkEnoughForWhite(theme.colors.primary, 6.5);
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={tab.label}
      onPress={onPress}
      style={styles.item}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.pill, { backgroundColor: `${theme.colors.primary}1F` }, pill]} />
      <Ionicons name={focused ? tab.active : tab.icon} size={22} color={color} />
      <Text variant="caption" style={{ color, fontSize: 11, lineHeight: 14 }}>
        {tab.label}
      </Text>
    </Pressable>
  );
}

export function FloatingTabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <Glass style={[styles.bar, FLOATING, { borderRadius: theme.radii.pill }]}>
        {state.routes.map((route, i) => (
          <TabItem
            key={route.key}
            name={route.name}
            focused={state.index === i}
            onPress={() => {
              if (state.index !== i) Haptics.selectionAsync();
              navigateToTab(route.key);
            }}
          />
        ))}
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16 },
  bar: {
    flexDirection: 'row',
    padding: 6,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, gap: 2 },
  pill: { borderRadius: 999 },
});
