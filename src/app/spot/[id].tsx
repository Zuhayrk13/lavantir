import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFeed, useMyDiscoveries, useRestaurants, useSession, useSpot, useSpotExplorers, useSpots, useUserList } from '@/data/hooks';
import { PAPER, Stamp, stampDate } from '@/features/island/Stamp';
import { RestaurantRow } from '@/features/map/RestaurantRow';
import { useUserLocation } from '@/features/map/useUserLocation';
import { BeforeYouGo } from '@/features/spot/BeforeYouGo';
import { FeeChip, FeeNotice } from '@/features/spot/FeeInfo';
import { SpotActions } from '@/features/spot/SpotActions';
import { SpotTile } from '@/features/spot/SpotTile';
import { CATEGORY_SINGULAR, DIFFICULTY_LABEL, VISIT_TIME } from '@/lib/categories';
import { userHref } from '@/lib/routes';
import { distanceMeters, formatDistance, UNLOCK_RANGE_M } from '@/lib/geo';
import { haptics } from '@/lib/haptics';
import { Avatar, Button, Card, CATEGORY_ICONS, Chip, EmptyScreen, palette, SpotImage, Text, useTheme } from '@/ui';
import { goBack } from '@/lib/goBack';
import { nearestAd } from '@/lib/sponsored';
import { SponsoredCard } from '@/features/sponsored/SponsoredCard';
import { useSponsored } from '@/features/sponsored/useSponsored';

const HERO = 400;
/** How far the page slides over the picture. The title has to stay above it. */
const BODY_OVERLAP = 24;

function RoundButton({ icon, label, onPress, color }: { icon: ComponentProps<typeof Ionicons>['name']; label: string; onPress(): void; color?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8}>
      <BlurView intensity={60} tint="dark" style={styles.round}>
        <Ionicons name={icon} size={20} color={color ?? palette.white} />
      </BlurView>
    </Pressable>
  );
}

export default function SpotScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data: spot, loading } = useSpot(id);
  const { data: spots = [] } = useSpots();
  const { data: restaurants = [] } = useRestaurants(id);
  const { data: feed = [] } = useFeed({ spotId: id });
  const isAdmin = useSession((s) => s.user?.isAdmin ?? false);
  const { discoveredIds, dates } = useMyDiscoveries();
  const foundOn = dates.get(id);
  const saved = useUserList('saved');
  const location = useUserLocation();
  const scrollY = useSharedValue(0);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const heroStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(scrollY.value, [-HERO, 0, HERO], [-HERO / 2, 0, HERO * 0.5], Extrapolation.CLAMP) },
      { scale: interpolate(scrollY.value, [-HERO, 0], [2, 1], Extrapolation.CLAMP) },
    ],
  }));
  const barStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [HERO - 160, HERO - 90], [0, 1], Extrapolation.CLAMP),
  }));

  const nearby = useMemo(
    () =>
      spot
        ? spots
            .filter((s) => s.id !== spot.id)
            .map((s) => ({ s, d: distanceMeters(spot.coordinate, s.coordinate) }))
            .sort((a, b) => a.d - b.d)
            .slice(0, 5)
        : [],
    [spot, spots],
  );
  const posts = feed.filter((p) => p.spotId === id);
  const partner = nearestAd(useSponsored(), spot ?? undefined, spots);
  const { data: explorers = [] } = useSpotExplorers(id);

  if (!spot) return <EmptyScreen loading={loading} message="This place does not exist, or it is not on the map any more." />;

  const discovered = discoveredIds.has(spot.id);
  const isSaved = saved.ids.has(spot.id);
  const distance = location.coordinate ? distanceMeters(location.coordinate, spot.coordinate) : null;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <Animated.View style={[styles.hero, heroStyle]}>
        <SpotImage spot={spot} height={HERO} radius={0} shade />
      </Animated.View>

      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <View style={{ height: HERO, justifyContent: 'flex-end', padding: 20, paddingBottom: BODY_OVERLAP + 14, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name={CATEGORY_ICONS[spot.category]} size={14} color={palette.white} />
            <Text variant="label" style={{ color: palette.white }}>
              {CATEGORY_SINGULAR[spot.category]} · {spot.region}
            </Text>
          </View>
          <Text variant="display" style={{ color: palette.white, fontSize: 36, lineHeight: 42 }}>
            {spot.name}
          </Text>
        </View>

        <View style={[styles.body, { backgroundColor: theme.colors.bg }]}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {foundOn ? (
              <View style={{ backgroundColor: PAPER, borderRadius: 18, padding: 4 }}>
                <Stamp spot={spot} date={foundOn} size={76} />
              </View>
            ) : (
              <View style={[styles.status, { backgroundColor: `${theme.colors.textMuted}22` }]}>
                <Ionicons name={discovered ? 'checkmark-circle' : 'lock-closed'} size={22} color={theme.colors.textMuted} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text variant="heading" style={{ fontSize: 16 }}>
                {discovered ? 'You discovered this spot' : 'Not discovered yet'}
              </Text>
              <Text variant="caption" color="textMuted">
                {discovered
                  ? foundOn
                    ? `On ${stampDate(foundOn)}. It is in colour on your map.`
                    : 'It is in colour on your map.'
                  : distance != null
                    ? `${formatDistance(distance)} away. Get within ${UNLOCK_RANGE_M} m to unlock it.`
                    : `Go there and get within ${UNLOCK_RANGE_M} m to unlock it.`}
              </Text>
            </View>
          </Card>

          {explorers.length > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flexDirection: 'row' }}>
                {explorers.slice(0, 5).map((u, i) => (
                  <Pressable
                    key={u.id}
                    onPress={() => router.push(userHref(u.id))}
                    style={{ marginLeft: i === 0 ? 0 : -10, borderRadius: 18, borderWidth: 2, borderColor: theme.colors.bg }}>
                    <Avatar user={u} size={32} />
                  </Pressable>
                ))}
              </View>
              <Text variant="caption" color="textMuted" style={{ flex: 1 }}>
                Found by {explorers.length} explorer{explorers.length === 1 ? '' : 's'}
                {discovered ? ', including you' : ''}
              </Text>
            </View>
          ) : null}

          <SpotActions
            spot={spot}
            extra={{
              icon: 'map',
              label: 'On map',
              onPress: () => router.navigate({ pathname: '/(tabs)', params: { spot: spot.id } }),
            }}
          />

          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Chip label={DIFFICULTY_LABEL[spot.difficulty]} tone="primary" />
            <Chip label={VISIT_TIME[spot.difficulty]} icon={<Ionicons name="time-outline" size={12} color={theme.colors.textMuted} />} />
            <FeeChip spot={spot} />
            {restaurants.length ? (
              <Chip
                label={`${restaurants.length} local ${restaurants.length === 1 ? 'eat' : 'eats'} nearby`}
                icon={<Ionicons name="restaurant-outline" size={12} color={theme.colors.textMuted} />}
              />
            ) : null}
          </View>

          <FeeNotice spot={spot} />
          {discovered ? null : <BeforeYouGo spot={spot} />}

          <View style={{ gap: 8 }}>
            <Text variant="label" color="textMuted">
              About
            </Text>
            <Text style={{ fontSize: 16, lineHeight: 24 }}>{spot.description}</Text>
          </View>

          <View style={{ gap: 10 }}>
            <View style={styles.sectionRow}>
              <Text variant="label" color="textMuted">
                From the community
              </Text>
              <Pressable onPress={() => router.push({ pathname: '/new-post', params: { spot: spot.id } })} hitSlop={8}>
                <Text variant="caption" color="primary">
                  + Post a photo
                </Text>
              </Pressable>
            </View>
            {posts.length === 0 ? (
              <Card style={{ gap: 10, alignItems: 'flex-start' }}>
                <Text color="textMuted">No photos from here yet. Be the first to share one.</Text>
                <Button
                  title="Share a photo"
                  variant="secondary"
                  onPress={() => router.push({ pathname: '/new-post', params: { spot: spot.id } })}
                  icon={<Ionicons name="camera-outline" size={18} color={theme.colors.text} />}
                />
              </Card>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginHorizontal: -20 }}
                contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }}>
                {posts.map((p) => (
                  <Pressable
                    key={p.id}
                    onPress={() => router.push(userHref(p.author.id))}
                    style={{ width: 220, gap: 8 }}>
                    {p.imageUris?.[0] ? (
                      <Image source={{ uri: p.imageUris[0] }} style={{ width: 220, height: 160, borderRadius: 18 }} contentFit="cover" />
                    ) : (
                      <SpotImage spot={{ ...spot, id: p.id }} height={160} radius={18} />
                    )}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Avatar user={p.author} size={24} />
                      <Text variant="caption" numberOfLines={1} style={{ flex: 1 }}>
                        {p.author.displayName}
                      </Text>
                    </View>
                    <Text variant="caption" color="textMuted" numberOfLines={2}>
                      {p.caption}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>

          {isAdmin ? (
            <Button
              title={spot.verified === false ? 'Edit spot (not checked yet)' : 'Edit spot'}
              variant="secondary"
              onPress={() => router.push({ pathname: '/edit-spot', params: { id: spot.id } })}
              icon={<Ionicons name="create-outline" size={18} color={theme.colors.text} />}
            />
          ) : null}

          {spot.status === 'pending' || spot.status === 'rejected' ? (
            <Card style={{ gap: 6, borderWidth: 1, borderColor: theme.colors.accent }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name={spot.status === 'pending' ? 'hourglass-outline' : 'close-circle-outline'} size={18} color={theme.colors.accent} />
                <Text variant="heading" style={{ fontSize: 15 }}>
                  {spot.status === 'pending' ? 'Waiting for approval' : 'Not approved'}
                </Text>
              </View>
              <Text variant="caption" color="textMuted">
                {spot.status === 'pending'
                  ? 'Only you can see this spot until an admin checks it.'
                  : spot.rejectionReason ?? 'An admin did not approve this spot.'}
              </Text>
            </Card>
          ) : null}

          <View style={{ gap: 4 }}>
            <Text variant="label" color="textMuted">
              Hidden gems nearby
            </Text>
            <Text variant="caption" color="textMuted">
              Small local places to try instead of the big chains.
            </Text>
            {restaurants.map((r) => (
              <RestaurantRow
                key={r.id}
                restaurant={r}
                distance={`${formatDistance(distanceMeters(spot.coordinate, r.coordinate))} from the spot`}
              />
            ))}
            {spot.status !== 'rejected' ? (
              <Pressable
                onPress={() => router.push({ pathname: '/suggest-restaurant', params: { spot: spot.id } })}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.suggest,
                  { borderColor: theme.colors.border, opacity: pressed ? 0.6 : 1, marginTop: restaurants.length ? 4 : 8 },
                ]}>
                <Ionicons name="add-circle-outline" size={20} color={theme.colors.primary} />
                <Text variant="caption" color="primary">
                  {restaurants.length ? 'Know another good place? Suggest it' : 'Know a good local place to eat here? Suggest it'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {partner ? (
            <View style={{ gap: 10 }}>
              <Text variant="label" color="textMuted">
                Partner nearby
              </Text>
              <SponsoredCard key={partner.id} ad={partner} near={spots.find((s) => s.id === partner.spotId)?.name} compact />
            </View>
          ) : null}

          <View style={{ gap: 10 }}>
            <Text variant="label" color="textMuted">
              Nearby spots
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }} style={{ marginHorizontal: -20 }}>
              <View style={{ width: 8 }} />
              {nearby.map(({ s, d }) => (
                <SpotTile key={s.id} spot={s} width={160} height={190} discovered={discoveredIds.has(s.id)} subtitle={formatDistance(d)} />
              ))}
              <View style={{ width: 8 }} />
            </ScrollView>
          </View>
        </View>
      </Animated.ScrollView>

      <Animated.View
        pointerEvents="none"
        style={[styles.bar, { height: insets.top + 58, backgroundColor: theme.colors.surface, borderColor: theme.colors.border }, barStyle]}>
        <Text variant="heading" numberOfLines={1} style={{ textAlign: 'center', paddingHorizontal: 72, fontSize: 16 }}>
          {spot.name}
        </Text>
      </Animated.View>
      <View style={[styles.topButtons, { top: insets.top + 8 }]} pointerEvents="box-none">
        <RoundButton icon="chevron-back" label="Back" onPress={goBack} />
        <RoundButton
          icon={isSaved ? 'bookmark' : 'bookmark-outline'}
          label={isSaved ? 'Remove from saved' : 'Save'}
          onPress={() => {
            haptics.light();
            saved.toggle(spot.id);
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  suggest: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed' },
  hero: { position: 'absolute', top: 0, left: 0, right: 0, height: HERO },
  body: { padding: 20, gap: 22, borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -BODY_OVERLAP },
  status: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingBottom: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    justifyContent: 'flex-end',
  },
  topButtons: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: 42, height: 42, borderRadius: 21, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
});
