import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { Text, useTheme } from '@/ui';

export function TextField({ label, error, ...input }: TextInputProps & { label: string; error?: string | null }) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? theme.colors.accent : focused ? theme.colors.primary : theme.colors.border;
  return (
    <View style={{ gap: 6 }}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      <TextInput
        placeholderTextColor={theme.colors.textMuted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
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
          },
        ]}
        {...input}
      />
      {error ? (
        <Text variant="caption" color="accent">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
