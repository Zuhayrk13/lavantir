import { View, type ViewProps } from 'react-native';

import { useTheme } from './theme/ThemeProvider';

export function Card({ style, ...rest }: ViewProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: theme.colors.surface,
          borderRadius: theme.radii.lg,
          padding: theme.spacing.md,
          shadowColor: '#000',
          shadowOpacity: theme.dark ? 0 : 0.06,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: theme.dark ? 0 : 2,
          borderWidth: theme.dark ? 1 : 0,
          borderColor: theme.colors.border,
        },
        style,
      ]}
      {...rest}
    />
  );
}
