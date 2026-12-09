import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { useTheme } from './theme/ThemeProvider';

export function ScreenHeader({
  title,
  subtitle,
  right,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Buttons shown next to the title. */
  right?: ReactNode;
  /** Extra content under the title (tabs, filters). */
  children?: ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <BlurView
      intensity={60}
      tint={theme.dark ? 'dark' : 'light'}
      style={[styles.wrap, { paddingTop: insets.top + theme.spacing.sm, borderColor: theme.colors.border }]}>
      <View style={[styles.row, { paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.md }]}>
        <View style={{ flex: 1 }}>
          <Text variant="title">{title}</Text>
          {subtitle ? (
            <Text variant="caption" color="textMuted">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right}
      </View>
      {children}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  wrap: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
