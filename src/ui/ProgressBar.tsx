import { View } from 'react-native';

import { useTheme } from './theme/ThemeProvider';

export function ProgressBar({ value, total }: { value: number; total: number }) {
  const theme = useTheme();
  const percent = total > 0 ? Math.min(100, (value / total) * 100) : 0;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: value }}
      style={{ height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: theme.colors.border }}>
      <View style={{ height: 6, borderRadius: 3, width: `${percent}%`, backgroundColor: theme.colors.primary }} />
    </View>
  );
}
