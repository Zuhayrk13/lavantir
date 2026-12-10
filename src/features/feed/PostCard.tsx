import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useUserList } from '@/data/hooks';
import type { FeedPost, Spot } from '@/data/types';
import { haptics } from '@/lib/haptics';
import { spotHref, userHref } from '@/lib/routes';
import { shareSpot } from '@/lib/spotActions';
import { Avatar, Card, palette, SpotImage, Text, useTheme } from '@/ui';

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

export function PostCard({ post, spot }: { post: FeedPost; spot: Spot | undefined }) {
  const theme = useTheme();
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
    heart.set(withSequence(withSpring(1.35, { damping: 6 }), withSpring(1)));
  };
  const toggle = () => {
    haptics.light();
    pop();
    liked.toggle(post.id);
  };
  const doubleTapLike = () => {
    burst.set(withSequence(withSpring(1, { damping: 9 }), withDelay(450, withTiming(0, { duration: 250 }))));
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
          <Text variant="heading" style={{ fontSize: 15 }} onPress={openAuthor}>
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
      </View>

      <GestureDetector gesture={doubleTap}>
        <View collapsable={false}>
          {post.imageUris?.[0] ? (
            <Image source={{ uri: post.imageUris[0] }} style={{ width: '100%', height: MEDIA_HEIGHT }} contentFit="cover" transition={250} />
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
});
