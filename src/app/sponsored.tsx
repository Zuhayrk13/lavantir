import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAllSponsored, useSession, useSponsoredActions, useSpots } from '@/data/hooks';
import type { SponsoredReport } from '@/data/types';
import { haptics } from '@/lib/haptics';
import { POSTS_PER_AD, showDay, sponsoredStatus, type SponsoredStatus } from '@/lib/sponsored';
import { BackHeader, Button, Card, Chip, EmptyScreen, Text, toast, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';

const STATUS: Record<SponsoredStatus, { label: string; tone: 'primary' | 'neutral' | 'accent' }> = {
  running: { label: 'Running', tone: 'primary' },
  planned: { label: 'Planned', tone: 'neutral' },
  paused: { label: 'Paused', tone: 'accent' },
  over: { label: 'Finished', tone: 'neutral' },
};

/** Admins: every ad, with its numbers. */
export default function SponsoredScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const me = useSession((s) => s.user);
  const { data: ads, loading, error, refresh } = useAllSponsored();

  if (!me?.isAdmin) return <EmptyScreen message="Only admins can open this page." />;
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <BackHeader title="Sponsored posts" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 40 }}>
        <Button
          title="New sponsored post"
          onPress={() => router.push('/edit-sponsored')}
          icon={<Ionicons name="add" size={20} color={theme.colors.onPrimary} />}
        />
        {loading ? <ActivityIndicator color={theme.colors.primary} /> : null}
        {error ? (
          <Card style={{ gap: 12 }}>
            <Text color="accent">{error.message}</Text>
            <Button title="Try again" variant="secondary" onPress={refresh} />
          </Card>
        ) : null}
        {ads && !ads.length ? (
          <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
            <Ionicons name="storefront-outline" size={36} color={theme.colors.primary} />
            <Text variant="heading">No ads yet</Text>
            <Text color="textMuted" style={{ textAlign: 'center' }}>
              Add one for a local business you like. People see it in the feed and on places nearby.
            </Text>
          </Card>
        ) : null}
        {ads?.map((ad) => (
          <AdRow key={ad.id} ad={ad} />
        ))}
        <Text variant="caption" color="textMuted">
          The feed shows one ad after every {POSTS_PER_AD} posts, so a short feed has none. Views and taps count at most
          once a day per phone. Your own visits don’t count.
        </Text>
      </ScrollView>
    </View>
  );
}

function AdRow({ ad }: { ad: SponsoredReport }) {
  const theme = useTheme();
  const { data: spots } = useSpots();
  const { setPaused, remove } = useSponsoredActions();
  const state = sponsoredStatus(ad);
  const near = spots?.find((s) => s.id === ad.spotId)?.name;

  const run = async (work: Promise<void>, done: string) => {
    try {
      await work;
      haptics.success();
      toast(done, 'checkmark-circle');
    } catch (e) {
      Alert.alert('That didn’t work', e instanceof Error ? e.message : 'Please try again.');
    }
  };
  const askRemove = () =>
    Alert.alert(`Delete the ad for ${ad.businessName}?`, 'Its views and taps are deleted too.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void run(remove(ad.id), 'Ad deleted') },
    ]);

  return (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Image source={{ uri: ad.photoUrl }} style={{ width: 64, height: 64, borderRadius: 12 }} contentFit="cover" />
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="heading" numberOfLines={2} style={{ fontSize: 16 }}>
            {ad.businessName}
          </Text>
          <Text variant="caption" color="textMuted">
            {showDay(ad.startsOn)} – {showDay(ad.endsOn)}
          </Text>
          <Text variant="caption" color="textMuted">
            {near ? `Near ${near}` : 'Feed only'}
          </Text>
        </View>
        <Pressable onPress={askRemove} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Delete the ad for ${ad.businessName}`}>
          <Ionicons name="trash-outline" size={20} color={theme.colors.textMuted} />
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Chip label={STATUS[state].label} tone={STATUS[state].tone} />
        <Text variant="caption">
          {ad.views} {ad.views === 1 ? 'view' : 'views'} · {ad.taps} {ad.taps === 1 ? 'tap' : 'taps'}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {state === 'over' ? null : (
          <Button
            title={ad.paused ? 'Resume' : 'Pause'}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => void run(setPaused(ad.id, !ad.paused), ad.paused ? 'Ad resumed' : 'Ad paused')}
          />
        )}
        <Button
          title={state === 'over' ? 'Run it again' : 'Edit'}
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => router.push({ pathname: '/edit-sponsored', params: { id: ad.id } })}
        />
      </View>
    </Card>
  );
}
