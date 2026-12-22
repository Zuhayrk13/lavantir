import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useModeration, useSession, useUserList } from '@/data/hooks';
import type { ReportReason } from '@/data/repositories';
import type { FeedPost, Spot } from '@/data/types';
import { haptics } from '@/lib/haptics';
import { spotHref, userHref } from '@/lib/routes';
import { shareSpot } from '@/lib/spotActions';
import { Avatar, Card, OptionsSheet, palette, SpotImage, Text, toast, useTheme, type SheetOption } from '@/ui';
import { Alert } from '@/ui/alert';

export function timeAgo(iso: string, now = Date.now()): string {
  const mins = Math.max(1, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const MEDIA_HEIGHT = 340;

const REPORT_REASONS: { key: ReportReason; label: string }[] = [
  { key: 'inappropriate', label: 'Inappropriate or offensive' },
  { key: 'spam', label: 'Spam or advertising' },
  { key: 'wrong_place', label: 'Wrong place / not in Mauritius' },
  { key: 'other', label: 'Something else' },
];

/** Swipe through a post's photos, with dots when there is more than one. */
function PhotoPager({ uris }: { uris: string[] }) {
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: MEDIA_HEIGHT }}>
      {width > 0 ? (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEnabled={uris.length > 1}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
          {uris.map((uri) => (
            <Image key={uri} source={{ uri }} style={{ width, height: MEDIA_HEIGHT }} contentFit="cover" transition={250} />
          ))}
        </ScrollView>
      ) : null}
      {uris.length > 1 ? (
        <View style={styles.dots} pointerEvents="none">
          {uris.map((uri, i) => (
            <View
              key={uri}
              style={[styles.dot, { backgroundColor: i === page ? palette.white : 'rgba(255,255,255,0.5)', width: i === page ? 16 : 6 }]}
            />
          ))}
        </View>
      ) : null}
      {uris.length > 1 ? (
        <View style={[styles.counter, { backgroundColor: 'rgba(0,0,0,0.5)' }]} pointerEvents="none">
          <Text variant="caption" style={{ color: palette.white, fontSize: 11, lineHeight: 14 }}>
            {page + 1}/{uris.length}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export function PostCard({ post, spot }: { post: FeedPost; spot: Spot | undefined }) {
  const theme = useTheme();
  const me = useSession((s) => s.user);
  const moderation = useModeration();
  const [menu, setMenu] = useState<'none' | 'main' | 'report'>('none');
  const isMine = me?.id === post.author.id;

  const menuOptions: SheetOption[] = isMine
    ? [
        {
          label: 'Delete post',
          icon: 'trash-outline',
          destructive: true,
          onPress: () =>
            Alert.alert('Delete this post?', 'It will be removed from the feed for everyone.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () =>
                  moderation.removePost(post.id).then(
                    () => toast('Post deleted', 'trash'),
                    (e: Error) => Alert.alert('Could not delete it', e.message),
                  ),
              },
            ]),
        },
      ]
    : [
        { label: 'Report post', icon: 'flag-outline', onPress: () => setTimeout(() => setMenu('report'), 350) },
        {
          label: `Block ${post.author.displayName}`,
          icon: 'ban-outline',
          destructive: true,
          onPress: () =>
            Alert.alert(
              `Block ${post.author.displayName}?`,
              'You won’t see each other’s posts, and any follow between you ends. You can unblock them in Settings.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Block',
                  style: 'destructive',
                  onPress: () =>
                    moderation.block(post.author.id).then(
                      () => toast(`${post.author.displayName} is blocked`, 'ban'),
                      (e: Error) => Alert.alert('Could not block', e.message),
                    ),
                },
              ],
            ),
        },
      ];

  const reportOptions: SheetOption[] = REPORT_REASONS.map((r) => ({
    label: r.label,
    onPress: () =>
      moderation.report(post.id, r.key).then(
        () => toast('Thanks for reporting. An admin will look at it.', 'flag'),
        (e: Error) => Alert.alert('Could not send the report', e.message),
      ),
  }));
  const liked = useUserList('liked');
  const saved = useUserList('saved');
  const isLiked = liked.ids.has(post.id);
  const heart = useSharedValue(1);
  const burst = useSharedValue(0);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heart.value }] }));
  const burstStyle = useAnimatedStyle(() => ({
    opacity: burst.value,
    transform: [{ scale: 0.6 + burst.value * 0.6 }],
  }));

  const pop = () => {
    heart.set(withSequence(withSpring(1.35, { mass: 1, damping: 10, stiffness: 300 }), withSpring(1, { mass: 1, damping: 12, stiffness: 250 })));
  };
  const toggle = () => {
    haptics.light();
    pop();
    liked.toggle(post.id);
  };
  const doubleTapLike = () => {
    burst.set(withSequence(withSpring(1, { mass: 1, damping: 12, stiffness: 220 }), withDelay(450, withTiming(0, { duration: 250 }))));
    if (!isLiked) {
      haptics.light();
      pop();
      liked.toggle(post.id);
    }
  };
  const doubleTap = Gesture.Tap().numberOfTaps(2).maxDelay(260).runOnJS(true).onEnd(doubleTapLike);

  const openAuthor = () => router.push(userHref(post.author.id));
  const openSpot = () => spot && router.push(spotHref(spot.id));

  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <View style={styles.header}>
        <Pressable onPress={openAuthor} accessibilityRole="button" accessibilityLabel={`${post.author.displayName}'s profile`}>
          <Avatar user={post.author} size={38} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text variant="heading" numberOfLines={1} style={{ fontSize: 15 }} onPress={openAuthor}>
            {post.author.displayName}
          </Text>
          <Pressable onPress={openSpot} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <Ionicons name="location" size={12} color={theme.colors.primary} />
            <Text variant="caption" color="primary" numberOfLines={1}>
              {spot?.name ?? 'Somewhere in Mauritius'}
            </Text>
          </Pressable>
        </View>
        <Text variant="caption" color="textMuted">
          {timeAgo(post.createdAt)}
        </Text>
        <Pressable
          onPress={() => setMenu('main')}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="More options for this post">
          <Ionicons name="ellipsis-horizontal" size={20} color={theme.colors.textMuted} />
        </Pressable>
      </View>
      <OptionsSheet visible={menu === 'main'} options={menuOptions} onClose={() => setMenu((m) => (m === 'main' ? 'none' : m))} />
      <OptionsSheet
        visible={menu === 'report'}
        title="Why are you reporting this?"
        options={reportOptions}
        onClose={() => setMenu('none')}
      />

      <GestureDetector gesture={doubleTap}>
        <View collapsable={false}>
          {post.imageUris?.length ? (
            <PhotoPager uris={post.imageUris} />
          ) : spot ? (
            <SpotImage spot={{ ...spot, id: post.id }} height={MEDIA_HEIGHT} width={600} radius={0} zoom={15} attribution />
          ) : (
            <View style={{ height: MEDIA_HEIGHT, backgroundColor: post.gradient[0] }} />
          )}
          <Animated.View pointerEvents="none" style={[styles.burst, burstStyle]}>
            <Ionicons name="heart" size={110} color={palette.white} style={styles.burstShadow} />
          </Animated.View>
        </View>
      </GestureDetector>

      <View style={styles.body}>
        <View style={styles.actions}>
          <Pressable onPress={toggle} hitSlop={10} style={styles.like} accessibilityRole="button" accessibilityLabel={isLiked ? 'Unlike' : 'Like'}>
            <Animated.View style={heartStyle}>
              <Ionicons name={isLiked ? 'heart' : 'heart-outline'} size={26} color={isLiked ? theme.colors.accent : theme.colors.text} />
            </Animated.View>
            <Text variant="caption" style={{ fontVariant: ['tabular-nums'] }}>
              {post.likes + (isLiked ? 1 : 0)}
            </Text>
          </Pressable>
          {spot ? (
            <Pressable onPress={() => shareSpot(spot)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Share">
              <Ionicons name="paper-plane-outline" size={23} color={theme.colors.text} />
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }} />
          {spot ? (
            <Pressable
              onPress={() => {
                haptics.light();
                saved.toggle(spot.id);
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={saved.ids.has(spot.id) ? 'Remove spot from saved' : 'Save this spot'}>
              <Ionicons
                name={saved.ids.has(spot.id) ? 'bookmark' : 'bookmark-outline'}
                size={23}
                color={saved.ids.has(spot.id) ? theme.colors.accent : theme.colors.text}
              />
            </Pressable>
          ) : null}
        </View>
        {post.caption ? (
          <Text>
            <Text style={{ fontFamily: theme.type.heading.fontFamily }} onPress={openAuthor}>
              {post.author.displayName}{' '}
            </Text>
            {post.caption}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  body: { padding: 14, gap: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  like: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  burst: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  burstShadow: { textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 18 },
  dots: { position: 'absolute', bottom: 12, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  dot: { height: 6, borderRadius: 3 },
  counter: { position: 'absolute', top: 12, right: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
});
