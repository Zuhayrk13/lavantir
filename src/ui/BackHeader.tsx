import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { useTheme } from './theme/ThemeProvider';
import { goBack } from '@/lib/goBack';

/** Top bar for screens you go back from. `modal` shows a cross instead of an arrow. */
export function BackHeader({ title, modal = false, right }: { title: string; modal?: boolean; right?: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.header,
        { paddingTop: modal && Platform.OS === 'ios' ? 14 : insets.top + 8, borderColor: theme.colors.border },
      ]}>
      <Pressable
        onPress={goBack}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={modal ? 'Close' : 'Back'}>
        <Ionicons name={modal ? 'close' : 'chevron-back'} size={26} color={theme.colors.text} />
      </Pressable>
      <Text variant="heading" numberOfLines={2} style={[{ flexShrink: 1, textAlign: 'center' }, title.length > 24 && { fontSize: 15, lineHeight: 19 }]}>
        {title}
      </Text>
      <View style={{ minWidth: 26, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
