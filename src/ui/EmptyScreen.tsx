import { ActivityIndicator, View } from 'react-native';

import { goBack } from '@/lib/goBack';

import { BackHeader } from './BackHeader';
import { Button } from './Button';
import { Text } from './Text';
import { useTheme } from './theme/ThemeProvider';

/** A whole page for something that is loading or does not exist. There is always a way back. */
export function EmptyScreen({ title = '', message, loading = false }: { title?: string; message: string; loading?: boolean }) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <BackHeader title={title} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, padding: 32 }}>
        {loading ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : (
          <>
            <Text color="textMuted" style={{ textAlign: 'center' }}>
              {message}
            </Text>
            <Button title="Go back" variant="secondary" onPress={goBack} />
          </>
        )}
      </View>
    </View>
  );
}
