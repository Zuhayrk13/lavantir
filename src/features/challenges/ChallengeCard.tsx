import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { Challenge } from '@/data/types';
import { challengeGoal, challengePhase, challengeTiming } from '@/lib/challenges';
import { challengeHref } from '@/lib/routes';
import { Card, Chip, Text, useTheme } from '@/ui';

export function ChallengeCard({ challenge, now }: { challenge: Challenge; now: number }) {
  const theme = useTheme();
  const phase = challengePhase(challenge, now);
  const invited = challenge.myStatus === 'invited';
  return (
    <Pressable
      onPress={() => router.push(challengeHref(challenge.id))}
      accessibilityRole="button"
      accessibilityLabel={`Open challenge ${challenge.name}`}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card style={[{ gap: 8 }, invited && { borderWidth: 1.5, borderColor: theme.colors.accent }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="heading" numberOfLines={1} style={{ flex: 1 }}>
            {challenge.name}
          </Text>
          <Chip label={challengeTiming(challenge, now)} tone={phase === 'running' ? 'primary' : 'neutral'} />
        </View>
        <Text variant="caption" color="textMuted">
          {invited ? `${challenge.creatorName} invited you. ` : ''}
          {challengeGoal(challenge)}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="people-outline" size={14} color={theme.colors.textMuted} />
          <Text variant="caption" color="textMuted" style={{ flex: 1 }}>
            {challenge.joinedCount} {challenge.joinedCount === 1 ? 'player' : 'players'}
            {challenge.spotIds ? ` · ${challenge.spotIds.length} places` : ' · all places'}
            {!invited && phase !== 'upcoming' ? ` · you visited ${challenge.visitedIds.length}` : ''}
          </Text>
        </View>
      </Card>
    </Pressable>
  );
}
