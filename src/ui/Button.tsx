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
  /** onImage: white outline, for photos and dark gradients in both light and dark mode. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'onImage';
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
    variant === 'primary' ? theme.colors.primary : variant === 'secondary' ? theme.colors.surfaceElevated : 'transparent';
  const fg = variant === 'primary' ? theme.colors.onPrimary : variant === 'onImage' ? palette.white : theme.colors.text;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPressIn={() => scale.set(withSpring(0.96, { damping: 15, stiffness: 300 }))}
      onPressOut={() => scale.set(withSpring(1, { damping: 12, stiffness: 250 }))}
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
          <Text variant="heading" style={{ color: fg, fontSize: 16 }}>
            {title}
          </Text>
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 54, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
