import { BlurView } from 'expo-blur';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { useTheme } from './theme/ThemeProvider';

export function ScreenHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <BlurView
      intensity={60}
      tint={theme.dark ? 'dark' : 'light'}
      style={[styles.wrap, { paddingTop: insets.top + theme.spacing.sm, borderColor: theme.colors.border }]}>
      <View style={{ paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.md }}>
        <Text variant="title">{title}</Text>
        {subtitle ? (
          <Text variant="caption" color="textMuted">
            {subtitle}
          </Text>
        ) : null}
      </View>
    </BlurView>
  );
}

const styles = StyleSheet.create({ wrap: { borderBottomWidth: StyleSheet.hairlineWidth } });
