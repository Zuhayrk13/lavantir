import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';

import type { FeedPost, Spot } from '@/data/types';
import { Avatar, Card, GradientImage, Text, useTheme } from '@/ui';

function timeAgo(iso: string, now = Date.now()): string {
  const mins = Math.max(1, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

export function PostCard({ post, spot }: { post: FeedPost; spot: Spot | undefined }) {
  const theme = useTheme();
  const [liked, setLiked] = useState(false);
  const heart = useSharedValue(1);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heart.value }] }));

  const toggle = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    heart.value = withSequence(withSpring(1.35, { damping: 6 }), withSpring(1));
    setLiked((v) => !v);
  };

  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <View style={styles.header}>
        <Avatar user={post.author} size={36} />
        <View style={{ flex: 1 }}>
          <Text variant="heading" style={{ fontSize: 15 }}>
            {post.author.displayName}
          </Text>
          <Text variant="caption" color="textMuted">
            {timeAgo(post.createdAt)}
          </Text>
        </View>
      </View>
      <View>
        <GradientImage colors={post.gradient} category={spot?.category ?? 'nature'} height={260} radius={0} />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.55)']} style={styles.shade}>
          <Ionicons name="location" size={14} color="#fff" />
          <Text variant="heading" style={{ color: '#fff', fontSize: 15 }}>
            {spot?.name ?? 'Somewhere in Mauritius'}
          </Text>
        </LinearGradient>
      </View>
      <View style={styles.body}>
        <Pressable onPress={toggle} hitSlop={10} style={styles.like} accessibilityRole="button" accessibilityLabel="Like">
          <Animated.View style={heartStyle}>
            <Ionicons name={liked ? 'heart' : 'heart-outline'} size={24} color={liked ? theme.colors.accent : theme.colors.text} />
          </Animated.View>
          <Text variant="caption">{post.likes + (liked ? 1 : 0)}</Text>
        </Pressable>
        <Text>{post.caption}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  shade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    paddingVertical: 12,
    paddingTop: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  body: { padding: 14, gap: 8 },
  like: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
