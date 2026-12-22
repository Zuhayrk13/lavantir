import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { SlideInDown, SlideInLeft } from 'react-native-reanimated';

import { useTheme } from '@/ui';
import { useIsWide } from '@/ui/layout';

import type { SheetFrameProps } from './SheetFrame';

/** In a browser: a card you can drag on small screens, a panel beside the map on large ones. */
export function SheetFrame(props: SheetFrameProps) {
  // Other content starts small and at the top again.
  return props.openKey ? <OpenSheet key={props.openKey} {...props} /> : null;
}

function OpenSheet({ bottomInset, onClose, children }: SheetFrameProps) {
  const theme = useTheme();
  const wide = useIsWide();
  const { height: screen } = useWindowDimensions();
  const [large, setLarge] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef(0);
  const room = screen - bottomInset;
  // Always tall enough for the main button, also on short screens.
  const base = large ? room * 0.92 : Math.max(room * 0.42, Math.min(252, room * 0.8));
  const height = Math.max(80, Math.min(room * 0.92, base - (drag ?? 0)));

  const release = () => {
    const moved = drag ?? 0;
    setDrag(null);
    if (Math.abs(moved) < 6) setLarge(!large); // A tap on the handle.
    else if (moved < -40) setLarge(true);
    else if (moved > 40 && large && moved < room * 0.5) setLarge(false);
    else if (moved > 40) onClose();
  };
  const handle = {
    onPointerDown: (e: { nativeEvent: PointerEvent; currentTarget: unknown }) => {
      start.current = e.nativeEvent.clientY;
      (e.currentTarget as Element).setPointerCapture(e.nativeEvent.pointerId);
      setDrag(0);
    },
    onPointerMove: (e: { nativeEvent: PointerEvent }) => {
      if (drag !== null) setDrag(e.nativeEvent.clientY - start.current);
    },
    onPointerUp: release,
    onPointerCancel: () => setDrag(null),
  };

  const place = wide
    ? { left: 16, top: 16, bottom: 16, width: 400 }
    : {
        left: 0,
        right: 0,
        bottom: bottomInset,
        height,
        // Follows the finger directly, then glides to its place.
        ...(drag === null ? { transitionProperty: 'height', transitionDuration: '220ms' } : null),
      };

  return (
    <Animated.View
      entering={(wide ? SlideInLeft : SlideInDown).duration(260)}
      style={[styles.sheet, { backgroundColor: theme.colors.surface }, place as object]}>
      {wide ? null : (
        <View {...(handle as object)} accessibilityRole="button" accessibilityLabel={large ? 'Make smaller' : 'Show more'} style={styles.grip}>
          <View style={[styles.bar, { backgroundColor: theme.colors.border }]} />
        </View>
      )}
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: wide ? 24 : 4, gap: 18, paddingBottom: 40 }}>{children}</ScrollView>
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close"
        style={[styles.close, { backgroundColor: theme.colors.surfaceElevated }]}>
        <Ionicons name="close" size={18} color={theme.colors.text} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', borderRadius: 28, overflow: 'hidden', boxShadow: '0 8px 40px rgba(0,0,0,0.22)', zIndex: 5 },
  grip: { height: 28, alignItems: 'center', justifyContent: 'center', cursor: 'pointer', touchAction: 'none', userSelect: 'none' } as object,
  bar: { width: 44, height: 4, borderRadius: 2 },
  close: { position: 'absolute', top: 14, right: 14, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
