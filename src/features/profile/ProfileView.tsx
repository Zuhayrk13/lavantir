import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFeed, useMyDiscoveries, useSession, useSpots, useUser, useUserList, useUserStats } from '@/data/hooks';
import type { FeedPost, Spot, User } from '@/data/types';
import { IslandMap } from '@/features/island/IslandMap';
import { SpotTile } from '@/features/spot/SpotTile';
import { computeBadges, explorerLevel } from '@/lib/badges';
import { haptics } from '@/lib/haptics';
import { spotHref } from '@/lib/routes';
import { islandProgress } from '@/lib/progress';
import { Avatar, Button, Card, darkEnoughForWhite, EmptyScreen, palette, Segmented, SpotImage, Text, toast, useTheme } from '@/ui';
import { useContentWidth } from '@/ui/layout';

import { BadgeShelf } from './BadgeShelf';

type Tab = 'discoveries' | 'posts' | 'saved';

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text variant="heading" style={{ color: palette.white, fontSize: 20, fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
      <Text variant="caption" style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12 }}>
        {label}
      </Text>
    </View>
  );
}

function PostGrid({ posts, spots, width }: { posts: FeedPost[]; spots: Spot[]; width: number }) {
  const size = (width - 4) / 3;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2, marginHorizontal: -20 }}>
      {posts.map((p, i) => {
        const spot = spots.find((s) => s.id === p.spotId);
        return (
          <Animated.View key={p.id} entering={FadeIn.delay(Math.min(i, 9) * 40)}>
            <Pressable onPress={() => spot && router.push(spotHref(spot.id))}>
              {p.imageUris?.[0] ? (
                <Image source={{ uri: p.imageUris[0] }} style={{ width: size, height: size }} contentFit="cover" />
              ) : spot ? (
                <SpotImage spot={{ ...spot, id: p.id }} height={size} width={size} radius={0} zoom={15} />
              ) : null}
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
}

function EmptyNote({ icon, text, action }: { icon: ComponentProps<typeof Ionicons>['name']; text: string; action?: ReactNode }) {
  const theme = useTheme();
  return (
    <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}>
      <Ionicons name={icon} size={30} color={theme.colors.primary} />
      <Text color="textMuted" style={{ textAlign: 'center' }}>
        {text}
      </Text>
      {action}
    </Card>
  );
}

/** Profile page for any user. `isMe` adds editing, settings and saved spots. */
export function ProfileView({ userId, header }: { userId: string; header?: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const width = useContentWidth();
  const me = useSession((s) => s.user);
  const isMe = me?.id === userId;
  const { data: other, loading: loadingUser } = useUser(userId);
  const user: User | null | undefined = isMe ? me : other;
  const { data: stats } = useUserStats(userId);
  const { data: spots = [] } = useSpots();
  const { data: feed = [] } = useFeed({ authorId: userId });
  const mine = useMyDiscoveries();
  const following = useUserList('following');
  const saved = useUserList('saved');
  const [tab, setTab] = useState<Tab>('discoveries');

  const discoveredIds = useMemo(
    () => (isMe ? mine.discoveredIds : new Set(stats?.discoveredSpotIds ?? [])),
    [isMe, mine.discoveredIds, stats],
  );
  const discovered = spots.filter((s) => discoveredIds.has(s.id));
  const posts = feed.filter((p) => p.author.id === userId);
  const savedSpots = spots.filter((s) => saved.ids.has(s.id));
  const badges = computeBadges({ spots, discoveredIds, posts: posts.length, saved: isMe ? saved.ids.size : 0 });
  const level = explorerLevel(discovered.length);
  const isFollowing = following.ids.has(userId);

  if (!user) return <EmptyScreen loading={loadingUser} message="This person is not on Laventir any more." />;

  const tileWidth = (width - 40 - 12) / 2;
  const tabs: { key: Tab; label: string }[] = [
    { key: 'discoveries', label: `Spots · ${discovered.length}` },
    { key: 'posts', label: `Posts · ${posts.length}` },
    ...(isMe ? [{ key: 'saved' as Tab, label: `Saved · ${savedSpots.length}` }] : []),
  ];

  return (
    <ScrollView style={{ backgroundColor: theme.colors.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
      <LinearGradient
        colors={[darkEnoughForWhite(user.avatarColor, 4.8), palette.lagoonDeep, palette.forest]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 26, gap: 16 }}>
        {header}
        <Animated.View entering={FadeInDown.springify()} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={styles.avatarRing}>
            <Avatar user={user} size={76} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text
              variant="title"
              style={[{ color: palette.white }, user.displayName.length > 14 && { fontSize: 23, lineHeight: 28 }]}
              numberOfLines={2}>
              {user.displayName}
            </Text>
            <View style={styles.level}>
              <Ionicons name="ribbon" size={12} color={palette.white} />
              <Text variant="caption" style={{ color: palette.white, fontSize: 12 }}>
                Level {level.level} · {level.title}
              </Text>
            </View>
          </View>
        </Animated.View>
        {user.bio ? <Text style={{ color: 'rgba(255,255,255,0.92)' }}>{user.bio}</Text> : null}
        <View style={styles.stats}>
          <Stat value={discovered.length} label="Spots" />
          <Stat value={posts.length} label="Posts" />
          <Stat value={stats?.followers ?? '–'} label="Followers" />
          <Stat value={stats?.following ?? '–'} label="Following" />
        </View>
        {isMe ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              title="Edit profile"
              variant="secondary"
              onPress={() => router.push('/edit-profile')}
              style={{ flex: 1 }}
              icon={<Ionicons name="create-outline" size={18} color={theme.colors.text} />}
            />
            <Button
              title="Share"
              variant="onImage"
              onPress={() => router.push('/share')}
              icon={<Ionicons name="share-outline" size={18} color={palette.white} />}
            />
          </View>
        ) : (
          <Button
            title={isFollowing ? 'Following' : 'Follow'}
            variant={isFollowing ? 'onImage' : 'secondary'}
            onPress={() => {
              haptics.medium();
              following.toggle(userId);
              toast(isFollowing ? `Unfollowed ${user.displayName}` : `Following ${user.displayName}`, 'person-add');
            }}
            icon={
              <Ionicons
                name={isFollowing ? 'checkmark' : 'person-add-outline'}
                size={18}
                color={isFollowing ? palette.white : theme.colors.text}
              />
            }
          />
        )}
      </LinearGradient>

      <View style={{ padding: 20, gap: 22 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
          <IslandMap
            spots={spots}
            discoveredIds={discoveredIds}
            width={118}
            colors={theme.dark ? { land: '#2C3535', border: '#3D4848' } : { land: '#D9DEDD', border: '#C2CACA' }}
          />
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="display" color="primary" style={{ fontSize: 34, lineHeight: 40 }}>
              {islandProgress(discovered.length, spots.length)}%
            </Text>
            <Text variant="heading">{isMe ? 'Your Mauritius' : `${user.displayName.split(' ')[0]}'s Mauritius`}</Text>
            <Text variant="caption" color="textMuted">
              {discovered.length} of {spots.length} spots discovered.
              {level.next != null ? ` ${level.next - discovered.length} more to reach level ${level.level + 1}.` : ' Every level reached!'}
            </Text>
          </View>
        </Card>

        {isMe ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              title="Passport"
              variant="secondary"
              style={{ flex: 1, paddingHorizontal: 12 }}
              onPress={() => router.push('/passport')}
              icon={<Ionicons name="book-outline" size={18} color={theme.colors.text} />}
            />
            <Button
              title="Districts"
              variant="secondary"
              style={{ flex: 1, paddingHorizontal: 12 }}
              onPress={() => router.push('/places')}
              icon={<Ionicons name="list" size={18} color={theme.colors.text} />}
            />
          </View>
        ) : null}

        <BadgeShelf badges={badges} />

        <Segmented options={tabs} value={tab} onChange={setTab} />

        {tab === 'discoveries' ? (
          discovered.length === 0 ? (
            <EmptyNote
              icon="map-outline"
              text={isMe ? 'Nothing yet. Pick a spot on the map and go see it for real.' : 'No discoveries yet.'}
              action={isMe ? <Button title="Open the map" variant="secondary" onPress={() => router.navigate('/(tabs)')} /> : undefined}
            />
          ) : (
            <View style={styles.grid}>
              {discovered.map((s, i) => (
                <Animated.View key={s.id} entering={FadeIn.delay(Math.min(i, 9) * 50)}>
                  <SpotTile spot={s} width={tileWidth} height={140} />
                </Animated.View>
              ))}
            </View>
          )
        ) : tab === 'posts' ? (
          posts.length === 0 ? (
            <EmptyNote
              icon="images-outline"
              text={isMe ? 'Share a photo from a place you visited.' : 'No posts yet.'}
              action={isMe ? <Button title="New post" variant="secondary" onPress={() => router.push('/new-post')} /> : undefined}
            />
          ) : (
            <PostGrid posts={posts} spots={spots} width={width} />
          )
        ) : savedSpots.length === 0 ? (
          <EmptyNote icon="bookmark-outline" text="Tap the bookmark on any spot to plan your next adventure." />
        ) : (
          <View style={styles.grid}>
            {savedSpots.map((s, i) => (
              <Animated.View key={s.id} entering={FadeIn.delay(Math.min(i, 9) * 50)}>
                <SpotTile spot={s} width={tileWidth} height={140} discovered={mine.discoveredIds.has(s.id)} />
              </Animated.View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  avatarRing: { padding: 3, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.35)' },
  level: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  stats: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
