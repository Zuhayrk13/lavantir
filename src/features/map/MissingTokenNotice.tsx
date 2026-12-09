import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { Card, Text, useTheme } from '@/ui';

export function MissingTokenNotice() {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: theme.colors.bg }}>
      <Card style={{ gap: 12 }}>
        <Ionicons name="map-outline" size={32} color={theme.colors.primary} />
        <Text variant="heading">The map needs a Mapbox token</Text>
        <Text color="textMuted">
          Add your Mapbox token to .env as EXPO_PUBLIC_MAPBOX_TOKEN, then rebuild the app.
        </Text>
      </Card>
    </View>
  );
}
