import { FlatList, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFeed, useSpots } from '@/data/hooks';
import { PostCard } from '@/features/feed/PostCard';
import { ScreenHeader, useTheme } from '@/ui';

export default function FeedScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data: posts = [], loading, refresh } = useFeed();
  const { data: spots = [] } = useSpots();

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <ScreenHeader title="Feed" subtitle="What the island has been discovering" />
      <FlatList
        data={posts}
        keyExtractor={(p) => p.id}
        refreshing={loading}
        onRefresh={refresh}
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 110 }}
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInDown.delay(Math.min(index, 5) * 70).duration(450)}>
            <PostCard post={item} spot={spots.find((s) => s.id === item.spotId)} />
          </Animated.View>
        )}
      />
    </View>
  );
}
