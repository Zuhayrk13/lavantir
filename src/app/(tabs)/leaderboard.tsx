import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLeaderboard, useSession } from '@/data/hooks';
import { Podium } from '@/features/leaderboard/Podium';
import { userHref } from '@/lib/routes';
import { Avatar, ScreenHeader, Text, useTheme } from '@/ui';

export default function LeaderboardScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const me = useSession((s) => s.user);
  const { data: entries = [], loading, refresh } = useLeaderboard();

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <ScreenHeader title="Top explorers" subtitle="Most spots discovered · tap anyone to follow" />
      <FlatList
        data={entries.slice(3)}
        keyExtractor={(e) => e.user.id}
        refreshing={loading}
        onRefresh={refresh}
        ListHeaderComponent={<Podium entries={entries} myId={me?.id} />}
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
        renderItem={({ item }) => {
          const mine = item.user.id === me?.id;
          return (
            <Pressable
              onPress={() => router.push(userHref(item.user.id))}
              accessibilityRole="button"
              style={({ pressed }) => ({
                opacity: pressed ? 0.7 : 1,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                marginHorizontal: 16,
                marginTop: 8,
                padding: 12,
                borderRadius: theme.radii.md,
                backgroundColor: mine ? `${theme.colors.primary}1F` : theme.colors.surface,
                borderWidth: mine ? 1.5 : 0,
                borderColor: theme.colors.primary,
              })}>
              <Text variant="heading" color="textMuted" style={{ width: 28, textAlign: 'center' }}>
                {item.rank}
              </Text>
              <Avatar user={item.user} size={38} />
              <Text variant="heading" style={{ flex: 1, fontSize: 15 }} numberOfLines={1}>
                {mine ? `${item.user.displayName} (you)` : item.user.displayName}
              </Text>
              <Text variant="caption" color="textMuted">
                {item.discoveredCount} spots
              </Text>
              <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
            </Pressable>
          );
        }}
      />
    </View>
  );
}
