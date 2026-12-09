import Ionicons from '@expo/vector-icons/Ionicons';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import type { LngLat, Spot } from '@/data/types';
import { CATEGORY_SINGULAR, VISIT_TIME } from '@/lib/categories';
import { distanceMeters, formatDistance } from '@/lib/geo';
import { haptics } from '@/lib/haptics';
import { CATEGORY_ICONS, SpotImage, Text, useTheme } from '@/ui';

type ViewToken<T> = { item: T; isViewable: boolean };

export type SpotCarouselHandle = { scrollTo(spotId: string): void };

const GAP = 10;

/** Swipeable cards along the bottom of the map. Swiping previews a spot; tapping opens it. */
export const SpotCarousel = forwardRef<
  SpotCarouselHandle,
  {
    spots: Spot[];
    discoveredIds: Set<string>;
    savedIds: Set<string>;
    userLocation: LngLat | null;
    bottom: number;
    onFocus(spot: Spot): void;
    onOpen(spot: Spot): void;
  }
>(function SpotCarousel({ spots, discoveredIds, savedIds, userLocation, bottom, onFocus, onOpen }, ref) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const cardWidth = width - 72;
  const list = useRef<FlatList<Spot>>(null);
  const programmatic = useRef(false);
  const lastFocused = useRef<string | null>(null);

  useImperativeHandle(ref, () => ({
    scrollTo(spotId) {
      const index = spots.findIndex((s) => s.id === spotId);
      if (index < 0) return;
      programmatic.current = true;
      lastFocused.current = spotId;
      list.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
      setTimeout(() => (programmatic.current = false), 700);
    },
  }));

  const onFocusRef = useRef(onFocus);
  useEffect(() => {
    onFocusRef.current = onFocus;
  }, [onFocus]);
  const [onViewable] = useState(() => ({ viewableItems }: { viewableItems: ViewToken<Spot>[] }) => {
    const first = viewableItems.find((v) => v.isViewable)?.item;
    if (!first) return;
    // The first report after mounting is just the initial card, not a swipe: don't move the camera.
    if (lastFocused.current === null) {
      lastFocused.current = first.id;
      return;
    }
    if (programmatic.current || first.id === lastFocused.current) return;
    lastFocused.current = first.id;
    haptics.select();
    onFocusRef.current(first);
  });

  const renderItem = useCallback(
    ({ item }: { item: Spot }) => {
      const discovered = discoveredIds.has(item.id);
      const distance = userLocation ? formatDistance(distanceMeters(userLocation, item.coordinate)) : null;
      return (
        <Pressable
          onPress={() => onOpen(item)}
          accessibilityRole="button"
          accessibilityLabel={`Open ${item.name}`}
          style={({ pressed }) => [
            styles.card,
            {
              width: cardWidth,
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            },
          ]}>
          <SpotImage spot={item} height={92} width={92} radius={16} style={{ width: 92 }} zoom={15.6} />
          <View style={{ flex: 1, gap: 4, justifyContent: 'center' }}>
            <View style={styles.row}>
              <Ionicons name={CATEGORY_ICONS[item.category]} size={12} color={theme.colors.primary} />
              <Text variant="label" color="primary" style={{ fontSize: 10, lineHeight: 12 }}>
                {CATEGORY_SINGULAR[item.category]}
              </Text>
              {savedIds.has(item.id) ? <Ionicons name="bookmark" size={12} color={theme.colors.accent} /> : null}
            </View>
            <Text variant="heading" numberOfLines={1} style={{ fontSize: 16 }}>
              {item.name}
            </Text>
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {item.region}
              {distance ? ` · ${distance}` : ''} · {VISIT_TIME[item.difficulty]}
            </Text>
            <View style={styles.row}>
              <Ionicons
                name={discovered ? 'checkmark-circle' : 'lock-closed'}
                size={13}
                color={discovered ? theme.colors.primary : theme.colors.textMuted}
              />
              <Text variant="caption" style={{ color: discovered ? theme.colors.primary : theme.colors.textMuted, fontSize: 12 }}>
                {discovered ? 'Discovered' : 'Visit to unlock'}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
        </Pressable>
      );
    },
    [cardWidth, discoveredIds, savedIds, userLocation, onOpen, theme],
  );

  if (spots.length === 0) return null;

  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOutDown.duration(180)}
      style={[styles.wrap, { bottom }]}
      pointerEvents="box-none">
      <FlatList
        ref={list}
        data={spots}
        keyExtractor={(s) => s.id}
        renderItem={renderItem}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + GAP}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: (width - cardWidth) / 2, gap: GAP }}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 70 }}
        getItemLayout={(_, index) => ({ length: cardWidth + GAP, offset: (cardWidth + GAP) * index, index })}
        onScrollToIndexFailed={() => {}}
      />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    paddingRight: 12,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
