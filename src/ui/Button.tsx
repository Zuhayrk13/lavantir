import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptics } from '@/lib/haptics';

import { Text } from './Text';
import { palette } from './theme/tokens';
import { useTheme } from './theme/ThemeProvider';

export type ButtonProps = {
  title: string;
  onPress(): void;
  /** For photos and dark gradients, the same in light and dark mode. onImage: white outline, light: solid white. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'onImage' | 'light';
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style }: ButtonProps) {
  const theme = useTheme();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const inactive = disabled || loading;

  const bg =
    variant === 'primary' ? theme.colors.primary : variant === 'secondary' ? theme.colors.surfaceElevated : variant === 'light' ? palette.white : 'transparent';
  const fg = variant === 'primary' ? theme.colors.onPrimary : variant === 'onImage' ? palette.white : variant === 'light' ? palette.n900 : theme.colors.text;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPressIn={() => scale.set(withSpring(0.96, { mass: 1, damping: 20, stiffness: 300 }))}
      onPressOut={() => scale.set(withSpring(1, { mass: 1, damping: 16, stiffness: 250 }))}
      onPress={() => {
        haptics.light();
        onPress();
      }}
      style={[
        styles.base,
        { backgroundColor: bg, borderRadius: theme.radii.pill, opacity: disabled ? 0.5 : 1 },
        variant === 'secondary' && { borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
        variant === 'onImage' && { borderWidth: 1, borderColor: 'rgba(255,255,255,0.55)' },
        animated,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator testID="button-spinner" color={fg} />
      ) : (
        <View style={styles.row}>
          {icon}
          <Text variant="heading" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: fg, fontSize: 16, flexShrink: 1 }}>
            {title}
          </Text>
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 54, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' },
});
