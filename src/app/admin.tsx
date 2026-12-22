import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IslandMap } from '@/features/island/IslandMap';
import { useAdminActions, useAdminQueues, useSession, useSpot, useUser } from '@/data/hooks';
import type { AdminReport } from '@/data/repositories';
import type { LngLat, Restaurant, Spot } from '@/data/types';
import { ReasonSheet } from '@/features/admin/ReasonSheet';
import { CATEGORY_SINGULAR, DIFFICULTY_LABEL } from '@/lib/categories';
import { distanceMeters, formatDistance } from '@/lib/geo';
import { haptics } from '@/lib/haptics';
import { spotHref } from '@/lib/routes';
import { Button, Card, EmptyScreen, Segmented, SpotImage, Text, toast, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';
import { goBack } from '@/lib/goBack';

type Tab = 'spots' | 'food' | 'reports' | 'verify';

function openInMaps([lng, lat]: LngLat, label: string) {
  const url =
    Platform.OS === 'ios'
      ? `https://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(label)}`
      : `geo:${lat},${lng}?q=${lat},${lng}(${encodeURIComponent(label)})`;
  Linking.openURL(url).catch(() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`));
}

/** Runs an admin action with a toast, or shows the error. */
async function run(work: Promise<void>, done: string) {
  try {
    await work;
    haptics.success();
    toast(done, 'checkmark-circle');
  } catch (e) {
    Alert.alert('That didn’t work', e instanceof Error ? e.message : 'Please try again.');
  }
}

function Submitter({ id }: { id?: string }) {
  const { data: user } = useUser(id ?? '');
  if (!id) return null;
  return (
    <Text variant="caption" color="textMuted">
      Sent by {user?.displayName ?? '…'}
    </Text>
  );
}

function SpotReview({ spot, onReject }: { spot: Spot; onReject(): void }) {
  const theme = useTheme();
  const { reviewSpot } = useAdminActions();
  return (
    <Card style={{ gap: 10 }}>
      {spot.photoUrls?.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {spot.photoUrls.map((uri) => (
            <Image key={uri} source={{ uri }} style={{ width: 150, height: 190, borderRadius: 14 }} contentFit="cover" />
          ))}
        </ScrollView>
      ) : null}
      <View>
        <Text variant="heading">{spot.name}</Text>
        <Text variant="caption" color="textMuted">
          {CATEGORY_SINGULAR[spot.category]} · {DIFFICULTY_LABEL[spot.difficulty]} · {spot.region}
        </Text>
        <Submitter id={spot.createdBy} />
      </View>
      {spot.description ? <Text>{spot.description}</Text> : null}
      <Pressable
        onPress={() => openInMaps(spot.coordinate, spot.name)}
        accessibilityRole="button"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <IslandMap
          spots={[spot]}
          discoveredIds={new Set([spot.id])}
          highlight={spot.id}
          width={84}
          colors={theme.dark ? { land: '#2C3535', border: '#3D4848' } : { land: '#D9DEDD', border: '#C2CACA' }}
        />
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="caption" color="textMuted">
            {spot.coordinate[1].toFixed(5)}, {spot.coordinate[0].toFixed(5)}
          </Text>
          <Text variant="caption" color="primary">
            Open the pin in Maps to check it from above
          </Text>
        </View>
      </Pressable>
      <View style={styles.actions}>
        <Button title="Reject" variant="secondary" onPress={onReject} style={{ flex: 1 }} />
        <Button
          title="Approve"
          onPress={() => run(reviewSpot(spot.id, true), `${spot.name} is live`)}
          style={{ flex: 1 }}
        />
      </View>
    </Card>
  );
}

function RestaurantReview({ restaurant, onReject }: { restaurant: Restaurant; onReject(): void }) {
  const { reviewRestaurant } = useAdminActions();
  const { data: spot } = useSpot(restaurant.spotId);
  return (
    <Card style={{ gap: 8 }}>
      <Text variant="heading">{restaurant.name}</Text>
      <Text variant="caption" color="textMuted">
        {[restaurant.cuisine, 'Rs'.repeat(restaurant.priceLevel)].filter(Boolean).join(' · ')}
        {spot ? ` · ${formatDistance(distanceMeters(spot.coordinate, restaurant.coordinate))} from ${spot.name}` : ''}
      </Text>
      <Submitter id={restaurant.createdBy} />
      {restaurant.note ? <Text>{restaurant.note}</Text> : null}
      <Pressable onPress={() => openInMaps(restaurant.coordinate, restaurant.name)} accessibilityRole="button">
        <Text variant="caption" color="primary">
          Open its pin in Maps
        </Text>
      </Pressable>
      <View style={styles.actions}>
        <Button title="Reject" variant="secondary" onPress={onReject} style={{ flex: 1 }} />
        <Button title="Approve" onPress={() => run(reviewRestaurant(restaurant.id, true), 'Restaurant approved')} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}

function ReportReview({ report }: { report: AdminReport }) {
  const { resolveReport } = useAdminActions();
  const reasons: Record<AdminReport['reason'], string> = {
    inappropriate: 'Inappropriate',
    spam: 'Spam',
    wrong_place: 'Wrong place',
    other: 'Other',
  };
  return (
    <Card style={{ gap: 8 }}>
      <Text variant="caption" color="accent">
        {reasons[report.reason]} · reported {report.reportCount} {report.reportCount === 1 ? 'time' : 'times'}
      </Text>
      {report.details ? <Text variant="caption" color="textMuted">“{report.details}”</Text> : null}
      {report.imageUris.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {report.imageUris.map((uri) => (
            <Image key={uri} source={{ uri }} style={{ width: 150, height: 190, borderRadius: 14 }} contentFit="cover" />
          ))}
        </ScrollView>
      ) : null}
      <Text>
        <Text style={{ fontWeight: '700' }}>{report.author.displayName} </Text>
        {report.caption}
      </Text>
      <View style={styles.actions}>
        <Button title="Keep it" variant="secondary" onPress={() => run(resolveReport(report.id, false), 'Report closed')} style={{ flex: 1 }} />
        <Button
          title="Remove post"
          onPress={() =>
            Alert.alert('Remove this post?', 'It disappears from the feed for everyone.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Remove', style: 'destructive', onPress: () => run(resolveReport(report.id, true), 'Post removed') },
            ])
          }
          style={{ flex: 1 }}
        />
      </View>
    </Card>
  );
}

function VerifyRow({ spot, onRemove }: { spot: Spot; onRemove(): void }) {
  const theme = useTheme();
  const { reviewSpot } = useAdminActions();
  return (
    <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 10 }}>
      <Pressable onPress={() => openInMaps(spot.coordinate, spot.name)} accessibilityLabel={`Check ${spot.name} in Maps`}>
        <SpotImage spot={spot} height={64} radius={12} style={{ width: 64 }} />
      </Pressable>
      <Pressable style={{ flex: 1 }} onPress={() => router.push(spotHref(spot.id))}>
        <Text variant="heading" style={{ fontSize: 15 }} numberOfLines={1}>
          {spot.name}
        </Text>
        <Text variant="caption" color="textMuted">
          {CATEGORY_SINGULAR[spot.category]} · {spot.region}
        </Text>
      </Pressable>
      <Pressable onPress={onRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${spot.name}`}>
        <Ionicons name="trash-outline" size={22} color={theme.colors.accent} />
      </Pressable>
      <Pressable
        onPress={() => run(reviewSpot(spot.id, true), `${spot.name} verified`)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`${spot.name} looks right`}>
        <Ionicons name="checkmark-circle" size={28} color={theme.colors.primary} />
      </Pressable>
    </Card>
  );
}

export default function AdminScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const me = useSession((s) => s.user);
  const { spots, restaurants, unverified, reports } = useAdminQueues();
  const { reviewSpot, reviewRestaurant } = useAdminActions();
  const [tab, setTab] = useState<Tab>('spots');
  const [rejecting, setRejecting] = useState<{ kind: 'spot' | 'restaurant'; id: string; name: string } | null>(null);

  if (!me?.isAdmin) return <EmptyScreen message="Only admins can open this page." />;

  const count = (n: number | undefined) => (n ? ` (${n})` : '');
  const current = { spots, food: restaurants, reports, verify: unverified }[tab];
  const items = (current.data ?? []) as unknown[];

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 8, borderColor: theme.colors.border }]}>
        <Pressable onPress={goBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={theme.colors.text} />
        </Pressable>
        <Text variant="heading">Admin</Text>
        <View style={{ width: 26 }} />
      </View>
      <View style={{ padding: 16, paddingBottom: 8 }}>
        <Segmented
          options={[
            { key: 'spots', label: `Spots${count(spots.data?.length)}` },
            { key: 'food', label: `Food${count(restaurants.data?.length)}` },
            { key: 'reports', label: `Reports${count(reports.data?.length)}` },
            { key: 'verify', label: `Check${count(unverified.data?.length)}` },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 8, gap: 14, paddingBottom: insets.bottom + 40 }}>
        {tab === 'verify' ? (
          <Text variant="caption" color="textMuted">
            Imported places whose position nobody has checked yet. Tap the picture to open it in Maps, ✓ if it’s right,
            or open it to edit.
          </Text>
        ) : null}
        {current.loading && !items.length ? <ActivityIndicator color={theme.colors.primary} /> : null}
        {current.error ? (
          <Text color="accent">{current.error.message}</Text>
        ) : !current.loading && !items.length ? (
          <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
            <Ionicons name="checkmark-done-circle-outline" size={36} color={theme.colors.primary} />
            <Text variant="heading">All caught up</Text>
            <Text color="textMuted">Nothing waiting here.</Text>
          </Card>
        ) : null}
        {tab === 'spots' &&
          spots.data?.map((s) => (
            <Animated.View key={s.id} entering={FadeIn} exiting={FadeOut} layout={LinearTransition}>
              <SpotReview spot={s} onReject={() => setRejecting({ kind: 'spot', id: s.id, name: s.name })} />
            </Animated.View>
          ))}
        {tab === 'food' &&
          restaurants.data?.map((r) => (
            <Animated.View key={r.id} entering={FadeIn} exiting={FadeOut} layout={LinearTransition}>
              <RestaurantReview restaurant={r} onReject={() => setRejecting({ kind: 'restaurant', id: r.id, name: r.name })} />
            </Animated.View>
          ))}
        {tab === 'reports' &&
          reports.data?.map((r) => (
            <Animated.View key={r.id} entering={FadeIn} exiting={FadeOut} layout={LinearTransition}>
              <ReportReview report={r} />
            </Animated.View>
          ))}
        {tab === 'verify' &&
          unverified.data?.map((s) => (
            <Animated.View key={s.id} entering={FadeIn} exiting={FadeOut} layout={LinearTransition}>
              <VerifyRow spot={s} onRemove={() => setRejecting({ kind: 'spot', id: s.id, name: s.name })} />
            </Animated.View>
          ))}
      </ScrollView>
      <ReasonSheet
        visible={!!rejecting}
        title={rejecting ? `Reject ${rejecting.name}?` : ''}
        onCancel={() => setRejecting(null)}
        onSubmit={(reason) => {
          const r = rejecting;
          setRejecting(null);
          if (!r) return;
          run(
            r.kind === 'spot' ? reviewSpot(r.id, false, reason) : reviewRestaurant(r.id, false, reason),
            `${r.name} rejected`,
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actions: { flexDirection: 'row', gap: 10 },
});
