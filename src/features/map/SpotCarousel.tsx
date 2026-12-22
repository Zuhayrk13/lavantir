import Ionicons from '@expo/vector-icons/Ionicons';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import type { LngLat, Spot } from '@/data/types';
import { FEE_ICON } from '@/features/spot/FeeInfo';
import { CATEGORY_SINGULAR, FEE_LABEL, VISIT_TIME } from '@/lib/categories';
import { distanceMeters, formatDistance } from '@/lib/geo';
import { haptics } from '@/lib/haptics';
import { CATEGORY_ICONS, SpotImage, Text, useTheme } from '@/ui';
import { useIsWide } from '@/ui/layout';

export type SpotCarouselHandle = { scrollTo(spotId: string): void };

const GAP = 10;
const WEB = Platform.OS === 'web';
/** Browsers snap to a card with CSS instead of the list's own setting. */
const SNAP_LIST = WEB ? ({ scrollSnapType: 'x mandatory' } as object) : null;
const SNAP_CARD = WEB ? ({ scrollSnapAlign: 'center' } as object) : null;

/** For a mouse, which cannot swipe. */
function ArrowButton({ side, offset, onPress }: { side: 'left' | 'right'; offset: number; onPress(): void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={side === 'left' ? 'Previous place' : 'Next place'}
      style={[styles.arrow, { [side]: offset, backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <Ionicons name={side === 'left' ? 'chevron-back' : 'chevron-forward'} size={20} color={theme.colors.text} />
    </Pressable>
  );
}

/** Swipeable cards along the bottom of the map. Swiping previews a spot; tapping opens it. */
export const SpotCarousel = forwardRef<
  SpotCarouselHandle,
  {
    spots: Spot[];
    discoveredIds: Set<string>;
    savedIds: Set<string>;
    userLocation: LngLat | null;
    /** The card to start on. */
    initialId?: string;
    bottom: number;
    onFocus(spot: Spot): void;
    onOpen(spot: Spot): void;
  }
>(function SpotCarousel({ spots, discoveredIds, savedIds, userLocation, initialId, bottom, onFocus, onOpen }, ref) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = useIsWide();
  const cardWidth = WEB ? Math.min(width - 72, 360) : width - 72;
  const list = useRef<FlatList<Spot>>(null);
  // Only a swipe by the user moves the map. Scrolling done by the app itself must not, or the
  // camera ends up at a card that was merely passed on the way.
  const swiping = useRef(false);
  const [initialIndex] = useState(() => Math.max(0, spots.findIndex((s) => s.id === initialId)));
  const focused = useRef(initialIndex);

  useImperativeHandle(ref, () => ({
    scrollTo(spotId) {
      const index = spots.findIndex((s) => s.id === spotId);
      if (index < 0) return;
      swiping.current = false;
      const near = Math.abs(index - focused.current) < 4;
      focused.current = index;
      list.current?.scrollToOffset({ offset: index * (cardWidth + GAP), animated: near });
    },
  }));

  // Browsers do not say when a swipe starts or ends: the list has settled once it stops moving.
  const still = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(still.current), []);
  const startSwipe = () => {
    swiping.current = true;
  };
  const webSwipe = WEB
    ? {
        onTouchStart: startSwipe,
        onWheel: startSwipe,
      }
    : null;
  const step = (by: number) => {
    const index = Math.max(0, Math.min(spots.length - 1, focused.current + by));
    if (index === focused.current) return;
    focused.current = index;
    list.current?.scrollToOffset({ offset: index * (cardWidth + GAP), animated: true });
    onFocus(spots[index]);
  };

  const settle = (x: number) => {
    if (!swiping.current) return;
    swiping.current = false;
    const index = Math.max(0, Math.min(spots.length - 1, Math.round(x / (cardWidth + GAP))));
    if (index === focused.current) return;
    focused.current = index;
    haptics.select();
    onFocus(spots[index]);
  };

  const renderItem = useCallback(
    ({ item }: { item: Spot }) => {
      const discovered = discoveredIds.has(item.id);
      const fee = item.entryFee ?? 'unknown';
      const distance = userLocation ? formatDistance(distanceMeters(userLocation, item.coordinate)) : null;
      return (
        <Pressable
          onPress={() => onOpen(item)}
          accessibilityRole="button"
          accessibilityLabel={`Open ${item.name}`}
          style={({ pressed }) => [
            styles.card,
            SNAP_CARD,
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
              <Ionicons name={FEE_ICON[fee]} size={13} color={fee === 'paid' ? theme.colors.accent : theme.colors.textMuted} />
              <Text
                variant="caption"
                style={{ color: fee === 'paid' ? theme.colors.accent : theme.colors.textMuted, fontSize: 12, marginRight: 6, flexShrink: 0 }}>
                {FEE_LABEL[fee]}
              </Text>
              <Ionicons
                name={discovered ? 'checkmark-circle' : 'lock-closed'}
                size={13}
                color={discovered ? theme.colors.primary : theme.colors.textMuted}
              />
              <Text variant="caption" style={{ color: discovered ? theme.colors.primary : theme.colors.textMuted, fontSize: 12 }}>
                {discovered ? 'Discovered' : 'Locked'}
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
      <View {...webSwipe}>
      <FlatList
        ref={list}
        style={SNAP_LIST}
        onScroll={
          WEB
            ? (e) => {
                const x = e.nativeEvent.contentOffset.x;
                clearTimeout(still.current);
                still.current = setTimeout(() => settle(x), 160);
              }
            : undefined
        }
        scrollEventThrottle={16}
        data={spots}
        keyExtractor={(s) => s.id}
        renderItem={renderItem}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + GAP}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: (width - cardWidth) / 2, gap: GAP }}
        initialScrollIndex={initialIndex}
        onScrollBeginDrag={() => (swiping.current = true)}
        onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.x)}
        getItemLayout={(_, index) => ({ length: cardWidth + GAP, offset: (cardWidth + GAP) * index, index })}
      />
      </View>
      {wide ? (
        <>
          <ArrowButton side="left" offset={width / 2 - cardWidth / 2 - 22} onPress={() => step(-1)} />
          <ArrowButton side="right" offset={width / 2 - cardWidth / 2 - 22} onPress={() => step(1)} />
        </>
      ) : null}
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
  arrow: {
    position: 'absolute',
    top: 34,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
