import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import type { ComponentProps } from 'react';
import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInRight, FadeOut, FadeOutRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { LightMode, MapStyleName } from '@/data/prefs';
import type { Spot } from '@/data/types';
import { CATEGORY_LABEL, CATEGORY_ORDER, type MapFilter } from '@/lib/categories';
import { haptics } from '@/lib/haptics';
import { CATEGORY_ICONS, SpotImage, Text, useTheme } from '@/ui';

type IconName = ComponentProps<typeof Ionicons>['name'];

const LIGHT_ICON: Record<LightMode, IconName> = {
  auto: 'time-outline',
  dawn: 'partly-sunny-outline',
  day: 'sunny-outline',
  dusk: 'cloudy-night-outline',
  night: 'moon-outline',
};

const FILTERS: { key: MapFilter; label: string; icon: IconName }[] = [
  { key: 'all', label: 'All', icon: 'apps-outline' },
  { key: 'saved', label: 'Saved', icon: 'bookmark-outline' },
  { key: 'undiscovered', label: 'To discover', icon: 'lock-closed-outline' },
  ...CATEGORY_ORDER.map((c) => ({ key: c as MapFilter, label: CATEGORY_LABEL[c], icon: CATEGORY_ICONS[c] })),
];

function ControlButton({
  icon,
  label,
  onPress,
  active,
}: {
  icon: IconName;
  label: string;
  onPress(): void;
  active?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        haptics.light();
        onPress();
      }}
      style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.92 : 1 }] })}>
      <BlurView
        intensity={80}
        tint={theme.dark ? 'dark' : 'light'}
        style={[
          styles.round,
          { borderColor: theme.colors.border },
          active && { backgroundColor: theme.colors.primary },
        ]}>
        <Ionicons name={icon} size={20} color={active ? theme.colors.onPrimary : theme.colors.text} />
      </BlurView>
    </Pressable>
  );
}

export function MapOverlay({
  spots,
  discoveredCount,
  filter,
  onFilter,
  onPickSpot,
  onRecenter,
  onLocate,
  mapStyle,
  onToggleStyle,
  lightMode,
  onCycleLight,
  touring,
  onTour,
  controlsBottom,
  showControls,
}: {
  spots: Spot[];
  discoveredCount: number;
  filter: MapFilter;
  onFilter(f: MapFilter): void;
  onPickSpot(spot: Spot): void;
  onRecenter(): void;
  onLocate(): void;
  mapStyle: MapStyleName;
  onToggleStyle(): void;
  lightMode: LightMode;
  onCycleLight(): void;
  touring: boolean;
  onTour(): void;
  controlsBottom: number;
  showControls: boolean;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return spots
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.region.toLowerCase().includes(q) ||
          CATEGORY_LABEL[s.category].toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [query, spots]);
  const tint = theme.dark ? 'dark' : 'light';

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 8 }]}>
      <View style={[styles.row, { paddingHorizontal: 16 }]}>
        <BlurView intensity={80} tint={tint} style={[styles.pill, styles.search, { borderColor: theme.colors.border }]}>
          <Ionicons name="search" size={18} color={theme.colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search beaches, hikes, regions…"
            placeholderTextColor={theme.colors.textMuted}
            style={[theme.type.body, { flex: 1, color: theme.colors.text, paddingVertical: 0 }]}
            returnKeyType="search"
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
            </Pressable>
          ) : null}
        </BlurView>
        <BlurView intensity={80} tint={tint} style={[styles.pill, { borderColor: theme.colors.border }]}>
          <Ionicons name="compass" size={16} color={theme.colors.primary} />
          <Text variant="caption" style={{ fontVariant: ['tabular-nums'] }}>
            {discoveredCount}/{spots.length}
          </Text>
        </BlurView>
      </View>

      {matches.length > 0 ? (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={{ paddingHorizontal: 16 }}>
          <BlurView intensity={95} tint={tint} style={[styles.results, { borderColor: theme.colors.border }]}>
            {matches.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => {
                  setQuery('');
                  Keyboard.dismiss();
                  onPickSpot(s);
                }}
                style={({ pressed }) => [styles.result, pressed && { opacity: 0.6 }]}>
                <SpotImage spot={s} height={40} width={40} radius={10} style={{ width: 40 }} zoom={15.6} />
                <View style={{ flex: 1 }}>
                  <Text variant="heading" style={{ fontSize: 15 }} numberOfLines={1}>
                    {s.name}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {s.region} · {CATEGORY_LABEL[s.category]}
                  </Text>
                </View>
                <Ionicons name="arrow-forward" size={16} color={theme.colors.textMuted} />
              </Pressable>
            ))}
          </BlurView>
        </Animated.View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingTop: 10 }}
          style={{ flexGrow: 0 }}>
          {FILTERS.map((f) => {
            const active = f.key === filter;
            return (
              <Pressable
                key={f.key}
                onPress={() => {
                  haptics.select();
                  onFilter(active && f.key !== 'all' ? 'all' : f.key);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}>
                <BlurView
                  intensity={80}
                  tint={tint}
                  style={[
                    styles.chip,
                    { borderColor: theme.colors.border },
                    active && { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
                  ]}>
                  <Ionicons name={f.icon} size={14} color={active ? theme.colors.onPrimary : theme.colors.text} />
                  <Text variant="caption" style={{ color: active ? theme.colors.onPrimary : theme.colors.text }}>
                    {f.label}
                  </Text>
                </BlurView>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <View style={{ flex: 1 }} pointerEvents="none" />
      {showControls ? (
        <Animated.View
          entering={FadeInRight.springify().damping(18)}
          exiting={FadeOutRight.duration(160)}
          style={[styles.controls, { bottom: controlsBottom }]}>
          <ControlButton
            icon={mapStyle === 'satellite' ? 'map-outline' : 'earth-outline'}
            label={mapStyle === 'satellite' ? 'Switch to 3D map' : 'Switch to satellite'}
            onPress={onToggleStyle}
          />
          <ControlButton icon={LIGHT_ICON[lightMode]} label="Change map lighting" onPress={onCycleLight} />
          <ControlButton icon={touring ? 'stop' : 'play'} label={touring ? 'Stop island tour' : 'Start island tour'} onPress={onTour} active={touring} />
          <ControlButton icon="navigate" label="Go to my location" onPress={onLocate} />
          <ControlButton icon="scan-outline" label="Show the whole island" onPress={onRecenter} />
          <ControlButton icon="add" label="Add a new spot" onPress={() => router.push('/submit-spot')} active />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  search: { flex: 1 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  results: { marginTop: 8, borderRadius: 20, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, paddingVertical: 6 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 8 },
  controls: { position: 'absolute', right: 16, gap: 10 },
  round: {
    width: 46,
    height: 46,
    borderRadius: 23,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
});
