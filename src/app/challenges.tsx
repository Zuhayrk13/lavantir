import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useChallengeActions, useMyChallenges } from '@/data/hooks';
import type { Challenge } from '@/data/types';
import { TextField } from '@/features/auth/TextField';
import { ChallengeCard } from '@/features/challenges/ChallengeCard';
import { useNow } from '@/features/challenges/useNow';
import { challengePhase } from '@/lib/challenges';
import { challengeHref } from '@/lib/routes';
import { BackHeader, Button, Card, Text, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';

export default function ChallengesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const { data, error, refresh } = useMyChallenges();
  const { join } = useChallengeActions();
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  // Invitations can arrive at any time.
  useFocusEffect(useCallback(() => refresh(), [refresh]));

  const all = data ?? [];
  const joined = all.filter((c) => c.myStatus === 'joined');
  const groups: { title: string; list: Challenge[] }[] = [
    { title: 'Invitations', list: all.filter((c) => c.myStatus === 'invited') },
    { title: 'Running', list: joined.filter((c) => challengePhase(c, now) === 'running') },
    { title: 'Starting soon', list: joined.filter((c) => challengePhase(c, now) === 'upcoming') },
    { title: 'Finished', list: joined.filter((c) => challengePhase(c, now) === 'finished') },
  ];

  const joinWithCode = async () => {
    setJoining(true);
    try {
      const id = await join(code);
      setCode('');
      router.push(challengeHref(id));
    } catch (e) {
      Alert.alert('Could not join', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <BackHeader title="Challenges" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} />}
        contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: insets.bottom + 40 }}>
        <Button
          title="New challenge"
          onPress={() => router.push('/new-challenge')}
          icon={<Ionicons name="add" size={20} color={theme.colors.onPrimary} />}
        />
        {error ? (
          <Card style={{ gap: 10 }}>
            <Text color="textMuted">{error.message}</Text>
            <Button title="Try again" variant="secondary" onPress={refresh} />
          </Card>
        ) : null}
        {data && !all.length ? (
          <Card style={{ gap: 6 }}>
            <Text variant="heading">Explore together</Text>
            <Text color="textMuted">
              Pick a duration, choose which places count and invite friends. Whoever visits the most places wins.
            </Text>
          </Card>
        ) : null}
        {groups.map((g) =>
          g.list.length ? (
            <View key={g.title} style={{ gap: 10 }}>
              <Text variant="label" color="textMuted">
                {g.title}
              </Text>
              {g.list.map((c) => (
                <ChallengeCard key={c.id} challenge={c} now={now} />
              ))}
            </View>
          ) : null,
        )}
        <Card style={{ gap: 12 }}>
          <TextField
            label="Join with a code"
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            placeholder="Code from your friend"
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
          />
          <Button title="Join" variant="secondary" onPress={joinWithCode} loading={joining} disabled={code.trim().length < 4} />
        </Card>
      </ScrollView>
    </View>
  );
}
