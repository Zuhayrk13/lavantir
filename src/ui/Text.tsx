import { Text as RNText, type TextProps } from 'react-native';

import { useTheme } from './theme/ThemeProvider';
import type { ThemeColors, TypeVariant } from './theme/tokens';

export type AppTextProps = TextProps & { variant?: TypeVariant; color?: keyof ThemeColors };

export function Text({ variant = 'body', color = 'text', style, ...rest }: AppTextProps) {
  const theme = useTheme();
  return <RNText style={[theme.type[variant], { color: theme.colors[color] }, style]} {...rest} />;
}
