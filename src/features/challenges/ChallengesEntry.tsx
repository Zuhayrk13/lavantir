import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useMyChallenges } from '@/data/hooks';
import { challengePhase } from '@/lib/challenges';
import { Card, Text, useTheme } from '@/ui';

import { useNow } from './useNow';

/** Way into challenges from the ranking, with waiting invitations. */
export function ChallengesEntry() {
  const theme = useTheme();
  const now = useNow();
  const { data: challenges = [] } = useMyChallenges();
  const invites = challenges.filter((c) => c.myStatus === 'invited').length;
  const running = challenges.filter((c) => c.myStatus === 'joined' && challengePhase(c, now) === 'running').length;
  const status = [
    invites ? `${invites} ${invites === 1 ? 'invitation' : 'invitations'} waiting` : null,
    running ? `${running} running` : null,
  ].filter(Boolean);
  return (
    <Pressable
      onPress={() => router.push('/challenges')}
      accessibilityRole="button"
      accessibilityLabel={['Challenges', ...status].join(', ')}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 14 }}>
        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 21,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: `${theme.colors.primary}22`,
          }}>
          <Ionicons name="trophy-outline" size={20} color={theme.colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="heading" style={{ fontSize: 16 }}>
            Challenges
          </Text>
          <Text variant="caption" color={invites ? 'accent' : 'textMuted'}>
            {status.length ? status.join(' · ') : 'Compete with a small group of friends'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
      </Card>
    </Pressable>
  );
}
