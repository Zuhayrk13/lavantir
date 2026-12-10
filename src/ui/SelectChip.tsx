import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';

import { haptics } from '@/lib/haptics';

import { Text } from './Text';
import { useTheme } from './theme/ThemeProvider';

/** A chip that can be switched on and off. */
export function SelectChip({
  label,
  icon,
  selected,
  onPress,
}: {
  label: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  selected: boolean;
  onPress(): void;
}) {
  const theme = useTheme();
  const color = selected ? theme.colors.onPrimary : theme.colors.text;
  return (
    <Pressable
      onPress={() => {
        haptics.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: 38,
        paddingHorizontal: 14,
        borderRadius: 19,
        borderWidth: 1,
        opacity: pressed ? 0.7 : 1,
        backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
        borderColor: selected ? theme.colors.primary : theme.colors.border,
      })}>
      {icon ? <Ionicons name={icon} size={14} color={color} /> : null}
      <Text variant="caption" style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}
