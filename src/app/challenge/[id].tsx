import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  useChallengeActions,
  useChallengeStandings,
  useMyChallenges,
  useMyDiscoveries,
  useSession,
  useSpots,
} from '@/data/hooks';
import type { Challenge, ChallengeStanding } from '@/data/types';
import { FriendPicker } from '@/features/challenges/FriendPicker';
import { useNow } from '@/features/challenges/useNow';
import { PlaceRow } from '@/features/spot/PlaceRow';
import { challengeGoal, challengePhase, challengeTiming, toggled } from '@/lib/challenges';
import { haptics } from '@/lib/haptics';
import { spotHref, userHref } from '@/lib/routes';
import { Avatar, BackHeader, Button, Card, ProgressBar, Text, toast, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';
import { shareText } from '@/lib/shareText';

const PLACES_SHOWN = 12;

export default function ChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { data, error, refresh } = useMyChallenges();
  const challenge = data?.find((c) => c.id === id);
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <BackHeader title={challenge?.name ?? 'Challenge'} />
      {challenge ? (
        <ChallengeDetail challenge={challenge} refresh={refresh} />
      ) : (
        <View style={{ padding: 24, gap: 12, alignItems: 'center' }}>
          <Text color="textMuted" style={{ textAlign: 'center' }}>
            {error ? error.message : data ? 'This challenge does not exist any more.' : 'Loading…'}
          </Text>
          {error ? <Button title="Try again" variant="secondary" onPress={refresh} /> : null}
        </View>
      )}
    </View>
  );
}

function ChallengeDetail({ challenge, refresh }: { challenge: Challenge; refresh(): void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const me = useSession((s) => s.user);
  const { data: spots = [] } = useSpots();
  const { discoveredIds } = useMyDiscoveries();
  const standings = useChallengeStandings(challenge.id);
  const actions = useChallengeActions();
  const [busy, setBusy] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [friends, setFriends] = useState(() => new Set<string>());
  const [showAll, setShowAll] = useState(false);

  const phase = challengePhase(challenge, now);
  const creator = challenge.creatorId === me?.id;
  const invited = challenge.myStatus === 'invited';
  const rows = standings.data ?? [];
  const visited = new Set(challenge.visitedIds);
  const allowed = challenge.spotIds;
  const places = spots.filter((s) => (allowed ? allowed.includes(s.id) : visited.has(s.id)));
  const goalCount = challenge.target ?? allowed?.length ?? spots.length;
  const winners = phase === 'finished' ? rows.filter((r) => r.status === 'joined' && r.rank === 1 && r.visited > 0) : [];

  const run = async (title: string, work: () => Promise<unknown>, done?: () => void) => {
    setBusy(true);
    try {
      await work();
      haptics.success();
      done?.();
    } catch (e) {
      Alert.alert(title, e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };
  const back = () => (router.canGoBack() ? router.back() : router.replace('/challenges'));
  const leave = () =>
    Alert.alert(
      creator ? 'Delete this challenge?' : 'Leave this challenge?',
      creator ? 'It is deleted for everyone in it.' : 'Your score in this challenge is removed. Your discoveries stay.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: creator ? 'Delete' : 'Leave',
          style: 'destructive',
          onPress: () => run(creator ? 'Could not delete' : 'Could not leave', () => actions.leave(challenge.id), back),
        },
      ],
    );
  const remove = (row: ChallengeStanding) =>
    Alert.alert(`Remove ${row.user.displayName}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => run('Could not remove', () => actions.removeMember(challenge.id, row.user.id)),
      },
    ]);
  const share = () =>
    shareText(
      `Join my Laventir challenge "${challenge.name}". In the app, open Ranks, then Challenges, and enter the code ${challenge.code}`,
    );

  return (
    <ScrollView
      refreshControl={
        <RefreshControl
          refreshing={false}
          onRefresh={() => {
            refresh();
            standings.refresh();
          }}
        />
      }
      contentContainerStyle={{ padding: 16, gap: 20, paddingBottom: insets.bottom + 40 }}>
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="time-outline" size={18} color={theme.colors.primary} />
          <Text variant="heading" color="primary">
            {challengeTiming(challenge, now)}
          </Text>
        </View>
        <Text color="textMuted">
          {challengeGoal(challenge)}. {allowed ? `Only ${allowed.length} chosen places count.` : 'Every place counts.'}
        </Text>
        {winners.length ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="trophy" size={18} color={theme.colors.accent} />
            <Text variant="heading" style={{ flex: 1, fontSize: 16 }}>
              {winners.map((w) => (w.user.id === me?.id ? 'You' : w.user.displayName)).join(' and ')} won
            </Text>
          </View>
        ) : null}
        {!invited && phase !== 'upcoming' ? (
          <View style={{ gap: 6 }}>
            <ProgressBar value={visited.size} total={goalCount} />
            <Text variant="caption" color="textMuted">
              You visited {visited.size} of {goalCount}
            </Text>
          </View>
        ) : null}
      </Card>

      {invited ? (
        <View style={{ gap: 10 }}>
          <Text>{challenge.creatorName} invited you to this challenge.</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              title="Join"
              style={{ flex: 1 }}
              loading={busy}
              onPress={() =>
                run('Could not join', () => actions.accept(challenge.id), () => toast('You are in. Good luck!', 'trophy'))
              }
            />
            <Button
              title="No thanks"
              variant="secondary"
              style={{ flex: 1 }}
              disabled={busy}
              onPress={() => run('Could not decline', () => actions.leave(challenge.id), back)}
            />
          </View>
        </View>
      ) : phase !== 'finished' ? (
        <Button
          title="Show places on the map"
          onPress={() => router.navigate({ pathname: '/(tabs)', params: { challenge: challenge.id } })}
          icon={<Ionicons name="map-outline" size={18} color={theme.colors.onPrimary} />}
        />
      ) : null}

      <View style={{ gap: 8 }}>
        <Text variant="label" color="textMuted">
          Standings
        </Text>
        {standings.error ? <Text color="textMuted">{standings.error.message}</Text> : null}
        {rows.map((r) => {
          const mine = r.user.id === me?.id;
          return (
            <Pressable
              key={r.user.id}
              onPress={() => router.push(userHref(r.user.id))}
              accessibilityRole="button"
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                borderRadius: theme.radii.md,
                opacity: pressed ? 0.7 : 1,
                backgroundColor: mine ? `${theme.colors.primary}1F` : theme.colors.surface,
              })}>
              <Text variant="heading" color="textMuted" style={{ width: 24, textAlign: 'center' }}>
                {r.status === 'joined' ? r.rank : '–'}
              </Text>
              <Avatar user={r.user} size={36} />
              <View style={{ flex: 1 }}>
                <Text variant="heading" numberOfLines={1} style={{ fontSize: 15 }}>
                  {mine ? 'You' : r.user.displayName}
                </Text>
                <Text variant="caption" color="textMuted">
                  {r.status === 'invited'
                    ? 'Invited'
                    : `${r.visited} ${r.visited === 1 ? 'place' : 'places'}${r.finishedAt ? ' · reached the goal' : ''}`}
                </Text>
              </View>
              {creator && !mine ? (
                <Pressable
                  onPress={() => remove(r)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${r.user.displayName}`}>
                  <Ionicons name="close-circle-outline" size={22} color={theme.colors.textMuted} />
                </Pressable>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {!invited && phase !== 'finished' ? (
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text variant="caption" color="textMuted">
                Code to join
              </Text>
              <Text variant="title" selectable numberOfLines={1} style={{ fontSize: 23 }}>
                {challenge.code}
              </Text>
            </View>
            <Button
              title="Share"
              variant="secondary"
              onPress={share}
              icon={<Ionicons name="share-outline" size={18} color={theme.colors.text} />}
            />
          </View>
          {creator && inviting ? (
            <View style={{ gap: 10 }}>
              <FriendPicker
                selected={friends}
                exclude={new Set(rows.map((r) => r.user.id))}
                onToggle={(f) => setFriends((s) => toggled(s, f))}
              />
              <Button
                title={friends.size ? `Invite ${friends.size}` : 'Invite'}
                disabled={!friends.size}
                loading={busy}
                onPress={() =>
                  run('Could not invite', () => actions.invite(challenge.id, [...friends]), () => {
                    setFriends(new Set());
                    setInviting(false);
                    toast('Invitation sent', 'person-add');
                  })
                }
              />
            </View>
          ) : creator ? (
            <Button
              title="Invite friends"
              variant="secondary"
              onPress={() => setInviting(true)}
              icon={<Ionicons name="person-add-outline" size={18} color={theme.colors.text} />}
            />
          ) : null}
        </Card>
      ) : null}

      {places.length ? (
        <View style={{ gap: 4, marginHorizontal: -16 }}>
          <Text variant="label" color="textMuted" style={{ paddingHorizontal: 16 }}>
            {allowed ? 'Places that count' : 'Places you visited'}
          </Text>
          {(showAll ? places : places.slice(0, PLACES_SHOWN)).map((s) => (
            <PlaceRow
              key={s.id}
              spot={s}
              // Here the tick means: visited during this challenge.
              discovered={visited.has(s.id)}
              distance={!visited.has(s.id) && discoveredIds.has(s.id) ? 'visit again' : null}
              onPress={() => router.push(spotHref(s.id))}
            />
          ))}
          {!showAll && places.length > PLACES_SHOWN ? (
            <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
              <Button title={`Show all ${places.length}`} variant="secondary" onPress={() => setShowAll(true)} />
            </View>
          ) : null}
        </View>
      ) : null}

      {!invited ? (
        <Button title={creator ? 'Delete challenge' : 'Leave challenge'} variant="ghost" onPress={leave} disabled={busy} />
      ) : null}
    </ScrollView>
  );
}
