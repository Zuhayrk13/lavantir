import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from './Text';
import { useTheme } from './theme/ThemeProvider';

export function Chip({ label, icon, tone = 'neutral' }: { label: string; icon?: ReactNode; tone?: 'neutral' | 'primary' | 'accent' }) {
  const theme = useTheme();
  const fg = tone === 'primary' ? theme.colors.primary : tone === 'accent' ? theme.colors.accent : theme.colors.textMuted;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: theme.radii.pill,
        backgroundColor: tone === 'neutral' ? theme.colors.surfaceElevated : `${fg}1F`,
        borderWidth: tone === 'neutral' ? 1 : 0,
        borderColor: theme.colors.border,
      }}>
      {icon}
      <Text variant="caption" style={{ color: fg }}>
        {label}
      </Text>
    </View>
  );
}
