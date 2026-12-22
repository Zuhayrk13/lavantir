import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { haptics } from '@/lib/haptics';

import { Text } from './Text';
import { useTheme } from './theme/ThemeProvider';

const PAD = 2;

/** Pill-style tabs with a sliding highlight. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: NoInfer<T>; label: string }[];
  value: T;
  onChange(key: NoInfer<T>): void;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.key === value));
  // The two pixels of padding on each side belong to no segment.
  const segment = Math.max(0, width - 2 * PAD) / options.length;
  const thumb = useAnimatedStyle(() => ({
    width: segment,
    transform: [{ translateX: withTiming(index * segment, { duration: 220, easing: Easing.out(Easing.cubic) }) }],
  }));

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.wrap, { backgroundColor: theme.dark ? theme.colors.surfaceElevated : theme.colors.border }]}>
      {width > 0 ? <Animated.View style={[styles.thumb, { backgroundColor: theme.colors.surface }, thumb]} /> : null}
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            style={styles.item}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) haptics.select();
              onChange(o.key);
            }}>
            <Text
              variant="caption"
              numberOfLines={1}
              style={{ color: active ? theme.colors.text : theme.colors.textMuted, fontSize: segment && segment < 76 ? 11 : options.length > 3 || (segment && segment < 100) ? 12.5 : 14 }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderRadius: 999, padding: PAD, height: 38 },
  thumb: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  item: { flex: 1, minWidth: 0, paddingHorizontal: 2, alignItems: 'center', justifyContent: 'center' },
});
