import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Keyboard, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInRight, FadeOut, FadeOutRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { LightMode, MapStyleName } from '@/data/prefs';
import type { Spot } from '@/data/types';
import { CATEGORY_LABEL, CATEGORY_ORDER, type MapFilter } from '@/lib/categories';
import { haptics } from '@/lib/haptics';
import { CATEGORY_ICONS, Glass, SpotImage, Text, useTheme } from '@/ui';
import { useIsWide } from '@/ui/layout';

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

/** Frosted glass, or solid colour when active: colour behind the blur washes out and hides white text. */
function Surface({ active, style, children }: { active?: boolean; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const theme = useTheme();
  if (active) return <View style={[style, { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }]}>{children}</View>;
  return (
    <Glass style={style}>
      {children}
    </Glass>
  );
}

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
      <Surface active={active} style={styles.round}>
        <Ionicons name={icon} size={20} color={active ? theme.colors.onPrimary : theme.colors.text} />
      </Surface>
    </Pressable>
  );
}

function FilterChip({
  icon,
  label,
  active,
  clear,
  onPress,
}: {
  icon: IconName;
  label: string;
  active: boolean;
  /** Show a cross: tapping removes this filter. */
  clear?: boolean;
  onPress(): void;
}) {
  const theme = useTheme();
  const color = active ? theme.colors.onPrimary : theme.colors.text;
  return (
    <Pressable
      onPress={() => {
        haptics.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}>
      <Surface active={active} style={styles.chip}>
        <Ionicons name={icon} size={14} color={color} />
        <Text variant="caption" style={{ color }}>
          {label}
        </Text>
        {clear ? <Ionicons name="close" size={14} color={color} /> : null}
      </Surface>
    </Pressable>
  );
}

export function MapOverlay({
  spots,
  discoveredCount,
  filter,
  onFilter,
  freeOnly,
  onFreeOnly,
  area,
  onClearArea,
  resultCount,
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
  placesHidden,
  onHidePlaces,
  onSearching,
}: {
  spots: Spot[];
  discoveredCount: number;
  filter: MapFilter;
  onFilter(f: MapFilter): void;
  /** Combines with the other filters. */
  freeOnly: boolean;
  onFreeOnly(on: boolean): void;
  /** The district or challenge the map is limited to. */
  area: { name: string; icon: IconName } | null;
  onClearArea(): void;
  /** Places left after filtering. */
  resultCount: number;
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
  /** Only the cleared areas are shown: no search, filters or place buttons. */
  placesHidden: boolean;
  onHidePlaces(): void;
  /** Something is typed in the search bar. */
  onSearching(on: boolean): void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const { width, height } = useWindowDimensions();
  // Browser bars and small phones leave little height: two columns, so the buttons stay clear of the search bar.
  const short = height - controlsBottom < 6 * 46 + 5 * 10 + insets.top + 120;
  const [query, setQueryState] = useState('');
  const setQuery = (text: string) => {
    setQueryState(text);
    onSearching(!!text.trim());
  };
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
      // Places called what you typed come before places that only share the district or type.
      .sort((a, b) => Number(b.name.toLowerCase().includes(q)) - Number(a.name.toLowerCase().includes(q)))
      .slice(0, 6);
  }, [query, spots]);

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 8 }]}>
      {placesHidden ? null : (
        <>
          <View style={[styles.row, { paddingHorizontal: 16 }, wide && { width: 500 }]}>
            <Glass style={[styles.pill, styles.search]}>
              <Ionicons name="search" size={18} color={theme.colors.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search places"
                placeholderTextColor={theme.colors.textMuted}
                style={[theme.type.body, { flex: 1, minWidth: 0, color: theme.colors.text, paddingVertical: 0 }]}
                returnKeyType="search"
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear search">
                  <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
                </Pressable>
              ) : null}
            </Glass>
            <Pressable
              onPress={() => router.push('/places')}
              accessibilityRole="button"
              accessibilityLabel={`${discoveredCount} of ${spots.length} places discovered. See all places by district`}>
              <Glass style={styles.pill}>
                <Ionicons name="list" size={16} color={theme.colors.primary} />
                <Text variant="caption" style={{ fontVariant: ['tabular-nums'] }}>
                  {discoveredCount}/{spots.length}
                </Text>
              </Glass>
            </Pressable>
          </View>

          {matches.length > 0 ? (
            <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={[{ paddingHorizontal: 16 }, wide && { width: 500 }]}>
              <View style={[styles.results, { borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]}>
                <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: Math.max(180, height - insets.top - 190) }}>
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
                </ScrollView>
              </View>
            </Animated.View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              // A mouse cannot swipe, so large windows show every filter.
              contentContainerStyle={[{ paddingHorizontal: 16, gap: 8, paddingTop: 10 }, wide && { flexWrap: 'wrap', width: Math.min(width, 1000) }]}
              style={{ flexGrow: 0 }}>
              {area ? <FilterChip icon={area.icon} label={area.name} active clear onPress={onClearArea} /> : null}
              <FilterChip icon="sparkles" label="Plan my day" active={false} onPress={() => router.push('/plan')} />
              <FilterChip icon="eye-off-outline" label="Hide places" active={false} onPress={onHidePlaces} />
              <FilterChip icon="happy-outline" label="Free entry" active={freeOnly} clear={freeOnly} onPress={() => onFreeOnly(!freeOnly)} />
              {FILTERS.map((f) => {
                const active = f.key === filter;
                return (
                  <FilterChip
                    key={f.key}
                    icon={f.icon}
                    label={f.label}
                    active={active}
                    onPress={() => onFilter(active && f.key !== 'all' ? 'all' : f.key)}
                  />
                );
              })}
            </ScrollView>
          )}
          {resultCount === 0 && spots.length > 0 && !query ? (
            <View style={{ paddingHorizontal: 16, paddingTop: 10, alignItems: 'flex-start' }}>
              <Glass style={styles.chip}>
                <Text variant="caption">No places match these filters</Text>
              </Glass>
            </View>
          ) : null}
        </>
      )}

      <View style={{ flex: 1 }} pointerEvents="none" />
      {showControls && !matches.length ? (
        <Animated.View
          entering={FadeInRight.springify()}
          exiting={FadeOutRight.duration(160)}
          style={[styles.controls, short && styles.controlsShort, { bottom: controlsBottom }]}>
          <ControlButton
            icon={mapStyle === 'satellite' ? 'map-outline' : 'earth-outline'}
            label={mapStyle === 'satellite' ? 'Switch to 3D map' : 'Switch to satellite'}
            onPress={onToggleStyle}
          />
          <ControlButton icon={LIGHT_ICON[lightMode]} label="Change map lighting" onPress={onCycleLight} />
          {placesHidden ? null : (
            <ControlButton icon={touring ? 'stop' : 'play'} label={touring ? 'Stop island tour' : 'Start island tour'} onPress={onTour} active={touring} />
          )}
          <ControlButton icon="navigate" label="Go to my location" onPress={onLocate} />
          <ControlButton icon="scan-outline" label="Show the whole island" onPress={onRecenter} />
          {placesHidden ? null : (
            <ControlButton icon="add" label="Add a new spot" onPress={() => router.push('/submit-spot')} active />
          )}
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
  controlsShort: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', width: 2 * 46 + 10 },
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
