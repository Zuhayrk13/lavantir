import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from './theme/ThemeProvider';

/**
 * Frosted glass for things that float over the map and photos. Blur alone takes on the colour behind it, so dark text
 * disappears over a night map: a layer of the page's own colour keeps it readable over anything.
 */
export function Glass({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const theme = useTheme();
  return (
    <BlurView intensity={80} tint={theme.dark ? 'dark' : 'light'} style={[{ borderColor: theme.colors.border }, style]}>
      {/* Behind everything: browsers would otherwise draw it over text fields. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: -1, backgroundColor: `${theme.colors.surface}E0` }]} />
      {children}
    </BlurView>
  );
}
