import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFeedPager, useSpots } from '@/data/hooks';
import { PostCard } from '@/features/feed/PostCard';
import { SponsoredCard } from '@/features/sponsored/SponsoredCard';
import { useSponsored } from '@/features/sponsored/useSponsored';
import { haptics } from '@/lib/haptics';
import { mixFeed } from '@/lib/sponsored';
import { Button, Card, ScreenHeader, Segmented, Text, useTheme } from '@/ui';

type Tab = 'all' | 'following';

export default function FeedScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('all');
  const { posts: visible, loading, error, refresh, loadMore, loadingMore } = useFeedPager({
    scope: tab === 'following' ? 'following' : 'everyone',
  });
  const { data: spotList } = useSpots();
  const spots = useMemo(() => spotList ?? [], [spotList]);
  const ads = useSponsored();
  const [turn] = useState(() => Math.random());
  // The people you follow come without ads.
  const items = mixFeed(visible, tab === 'all' ? ads : [], spots, turn);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <ScreenHeader
        title="Feed"
        subtitle="What the island has been discovering"
        right={
          <Pressable
            onPress={() => {
              haptics.light();
              router.push('/new-post');
            }}
            accessibilityRole="button"
            accessibilityLabel="New post"
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: theme.colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ scale: pressed ? 0.92 : 1 }],
            })}>
            <Ionicons name="add" size={26} color={theme.colors.onPrimary} />
          </Pressable>
        }>
        <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
          <Segmented
            options={[
              { key: 'all', label: 'For you' },
              { key: 'following', label: 'Following' },
            ]}
            value={tab}
            onChange={setTab}
          />
        </View>
      </ScreenHeader>
      <FlatList
        data={items}
        keyExtractor={(item) => (item.kind === 'post' ? item.post.id : `ad-${item.ad.id}`)}
        refreshing={loading && visible.length > 0}
        onRefresh={refresh}
        onEndReached={loadMore}
        onEndReachedThreshold={0.6}
        ListFooterComponent={loadingMore ? <ActivityIndicator style={{ marginVertical: 12 }} color={theme.colors.primary} /> : undefined}
        contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: insets.bottom + 110 }}
        ListEmptyComponent={
          loading ? undefined : error ? (
            <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
              <Ionicons name="cloud-offline-outline" size={36} color={theme.colors.accent} />
              <Text variant="heading">Couldn’t load the feed</Text>
              <Text color="textMuted" style={{ textAlign: 'center' }}>
                {error.message}
              </Text>
              <Button title="Try again" variant="secondary" onPress={refresh} />
            </Card>
          ) : (
            <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
              <Ionicons name="people-outline" size={36} color={theme.colors.primary} />
              <Text variant="heading">{tab === 'following' ? 'Follow some explorers' : 'No posts yet'}</Text>
              <Text color="textMuted" style={{ textAlign: 'center' }}>
                {tab === 'following'
                  ? 'Tap a name on a post or on the leaderboard to see their profile and follow them.'
                  : 'Be the first to share a place you discovered.'}
              </Text>
              {tab === 'following' ? (
                <Button title="See top explorers" variant="secondary" onPress={() => router.navigate('/leaderboard')} />
              ) : (
                <Button title="Share a photo" onPress={() => router.push('/new-post')} />
              )}
            </Card>
          )
        }
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInDown.delay(Math.min(index, 5) * 70).duration(450)}>
            {item.kind === 'post' ? (
              <PostCard post={item.post} spot={spots.find((s) => s.id === item.post.spotId)} />
            ) : (
              <SponsoredCard ad={item.ad} near={spots.find((s) => s.id === item.ad.spotId)?.name} />
            )}
          </Animated.View>
        )}
      />
    </View>
  );
}
