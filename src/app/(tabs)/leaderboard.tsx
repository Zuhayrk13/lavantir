import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLeaderboard, useSession, useUserList } from '@/data/hooks';
import { useChallengeStore } from '@/data/session';
import type { LeaderboardEntry } from '@/data/types';
import { ChallengesEntry } from '@/features/challenges/ChallengesEntry';
import { Podium } from '@/features/leaderboard/Podium';
import { userHref } from '@/lib/routes';
import { Avatar, Card, ScreenHeader, Segmented, Text, useTheme } from '@/ui';

/** Re-number ranks after filtering (ties share a rank). */
function rerank(list: LeaderboardEntry[]): LeaderboardEntry[] {
  const out: LeaderboardEntry[] = [];
  list.forEach((e, i) => {
    const prev = out[i - 1];
    out.push({ ...e, rank: prev && prev.discoveredCount === e.discoveredCount ? prev.rank : i + 1 });
  });
  return out;
}

export default function LeaderboardScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const me = useSession((s) => s.user);
  const { data: all = [], loading, refresh } = useLeaderboard();
  const following = useUserList('following');
  const [scope, setScope] = useState<'everyone' | 'following'>('everyone');
  const entries = useMemo(
    () => (scope === 'everyone' ? all : rerank(all.filter((e) => following.ids.has(e.user.id) || e.user.id === me?.id))),
    [scope, all, following.ids, me?.id],
  );
  // Invitations can arrive at any time: look again whenever this tab opens.
  useFocusEffect(useCallback(() => useChallengeStore.getState().bump(), []));
  const myEntry = all.find((e) => e.user.id === me?.id);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <ScreenHeader
        title="Top explorers"
        subtitle={myEntry ? `You are #${myEntry.rank} of ${all.length} explorers` : 'Most spots discovered'}>
        <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
          <Segmented
            options={[
              { key: 'everyone', label: 'Everyone' },
              { key: 'following', label: 'Following' },
            ]}
            value={scope}
            onChange={setScope}
          />
        </View>
      </ScreenHeader>
      <FlatList
        data={entries.slice(3)}
        keyExtractor={(e) => e.user.id}
        refreshing={loading}
        onRefresh={refresh}
        ListHeaderComponent={
          <>
            <ChallengesEntry />
            <Podium entries={entries} myId={me?.id} />
          </>
        }
        ListFooterComponent={
          scope === 'following' && entries.length <= 1 ? (
            <Card style={{ margin: 16, gap: 6 }}>
              <Text variant="heading">Compete with friends</Text>
              <Text color="textMuted">Tap any explorer to open their profile and follow them. They will show up here.</Text>
            </Card>
          ) : undefined
        }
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
                {mine ? 'You' : item.user.displayName}
              </Text>
              <Text variant="caption" color="textMuted">
                {item.discoveredCount} {item.discoveredCount === 1 ? 'spot' : 'spots'}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
            </Pressable>
          );
        }}
      />
    </View>
  );
}
