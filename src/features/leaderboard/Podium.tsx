import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';

import type { LeaderboardEntry } from '@/data/types';
import { userHref } from '@/lib/routes';
import { Avatar, palette, Text, useTheme } from '@/ui';

const HEIGHTS = [120, 92, 72];
const MEDALS = ['#E8B931', '#B8C2C8', '#CD8A5A'];
const ORDER = [1, 0, 2]; // second, first, third

export function Podium({ entries, myId }: { entries: LeaderboardEntry[]; myId?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      {ORDER.map((i) => {
        const e = entries[i];
        if (!e) return <View key={i} style={{ flex: 1 }} />;
        const mine = e.user.id === myId;
        return (
          <Animated.View key={e.user.id} entering={FadeInUp.delay(i * 120).springify()} style={styles.col}>
            <Pressable
              onPress={() => router.push(userHref(e.user.id))}
              accessibilityRole="button"
              accessibilityLabel={`${e.user.displayName}'s profile`}
              style={[styles.ring, { borderColor: MEDALS[i] }]}>
              <Avatar user={e.user} size={i === 0 ? 64 : 52} />
            </Pressable>
            <Text variant="heading" numberOfLines={1} style={{ fontSize: 14, color: mine ? theme.colors.primary : theme.colors.text }}>
              {mine ? 'You' : e.user.displayName}
            </Text>
            <Text variant="caption" color="textMuted">
              {e.discoveredCount} {e.discoveredCount === 1 ? 'spot' : 'spots'}
            </Text>
            <View style={[styles.block, { height: HEIGHTS[i], backgroundColor: i === 0 ? palette.lagoonDeep : theme.colors.surfaceElevated }]}>
              <Text variant="title" style={{ color: i === 0 ? '#fff' : theme.colors.text }}>
                {e.rank}
              </Text>
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 16, paddingTop: 16 },
  col: { flex: 1, alignItems: 'center', gap: 4 },
  ring: { borderWidth: 3, borderRadius: 999, padding: 2 },
  block: { width: '100%', borderTopLeftRadius: 16, borderTopRightRadius: 16, alignItems: 'center', paddingTop: 10, marginTop: 6 },
});
