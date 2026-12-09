import { ScrollView, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuthActions, useMyDiscoveries, useSession, useSpots } from '@/data/hooks';
import { ProgressRing } from '@/features/profile/ProgressRing';
import { islandProgress } from '@/lib/progress';
import { Avatar, Button, Card, GradientImage, Text, useTheme } from '@/ui';

export default function ProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const user = useSession((s) => s.user);
  const { data: spots = [] } = useSpots();
  const { discoveredIds } = useMyDiscoveries();
  const { signOut } = useAuthActions();
  const discovered = spots.filter((s) => discoveredIds.has(s.id));

  if (!user) return null;

  return (
    <ScrollView
      style={{ backgroundColor: theme.colors.bg }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 120, gap: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar user={user} size={64} />
        <View style={{ flex: 1 }}>
          <Text variant="title">{user.displayName}</Text>
          <Text variant="caption" color="textMuted">
            {discovered.length} of {spots.length} spots discovered
          </Text>
        </View>
      </View>

      <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
        <ProgressRing percent={islandProgress(discovered.length, spots.length)} />
      </Card>

      <View style={{ gap: 12 }}>
        <Text variant="label" color="textMuted">
          Your discoveries
        </Text>
        {discovered.length === 0 ? (
          <Card>
            <Text color="textMuted">Nothing yet. Head to the map, pick a spot and go see it for real.</Text>
          </Card>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {discovered.map((s, i) => (
              <Animated.View key={s.id} entering={FadeIn.delay(i * 60)} style={{ width: '47%', gap: 6 }}>
                <GradientImage colors={s.gradient} category={s.category} height={110} radius={18} />
                <Text variant="heading" style={{ fontSize: 14 }} numberOfLines={1}>
                  {s.name}
                </Text>
              </Animated.View>
            ))}
          </View>
        )}
      </View>

      <Button title="Log out" variant="secondary" onPress={signOut} />
    </ScrollView>
  );
}
