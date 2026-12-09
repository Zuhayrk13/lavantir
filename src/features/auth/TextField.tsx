import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { Text, useTheme } from '@/ui';

export function TextField({
  label,
  error,
  style,
  secureTextEntry,
  onFocus,
  onBlur,
  ...input
}: TextInputProps & { label: string; error?: string | null }) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const borderColor = error ? theme.colors.accent : focused ? theme.colors.primary : theme.colors.border;
  return (
    <View style={{ gap: 6 }}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      <View>
        <TextInput
          placeholderTextColor={theme.colors.textMuted}
          secureTextEntry={secureTextEntry && !revealed}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            theme.type.body,
            {
              color: theme.colors.text,
              backgroundColor: theme.colors.surface,
              borderColor,
              borderWidth: 1.5,
              borderRadius: theme.radii.md,
              paddingHorizontal: 16,
              paddingVertical: 14,
              paddingRight: secureTextEntry ? 48 : 16,
            },
            style,
          ]}
          {...input}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setRevealed((r) => !r)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            style={{ position: 'absolute', right: 14, top: 0, bottom: 0, justifyContent: 'center' }}>
            <Ionicons name={revealed ? 'eye-off-outline' : 'eye-outline'} size={20} color={theme.colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text variant="caption" color="accent">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
