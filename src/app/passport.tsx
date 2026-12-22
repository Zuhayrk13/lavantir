import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMyDiscoveries, useSession, useSpots } from '@/data/hooks';
import { IslandMap } from '@/features/island/IslandMap';
import { PAPER, PAPER_TEXT, Stamp, stampDate } from '@/features/island/Stamp';
import { passportPages, passportStats, type PassportPage } from '@/lib/passport';
import { spotHref } from '@/lib/routes';
import { BackHeader, Button, palette, Text, useTheme } from '@/ui';
import { useContentWidth } from '@/ui/layout';

const COLUMNS = 3;

/** Every place you discovered as a dated stamp, one page per month. */
export default function PassportScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const width = useContentWidth();
  const me = useSession((s) => s.user);
  const { data: spots = [] } = useSpots();
  const { dates, discoveredIds } = useMyDiscoveries();
  const pages = useMemo(() => passportPages(spots, dates), [spots, dates]);
  const stats = useMemo(() => passportStats(spots, dates), [spots, dates]);
  const cell = (width - 32 - 24) / COLUMNS;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <BackHeader title="Passport" />
      <FlatList
        data={pages}
        keyExtractor={(p) => p.key}
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 32 }}
        ListHeaderComponent={
          <LinearGradient colors={['#0B6B68', '#052322']} start={{ x: 0, y: 0 }} end={{ x: 0.7, y: 1 }} style={styles.cover}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text variant="label" style={{ color: 'rgba(255,255,255,0.75)' }}>
                Laventir passport
              </Text>
              <Text
                variant="title"
                numberOfLines={3}
                style={[{ color: palette.white }, (me?.displayName.length ?? 0) > 12 && { fontSize: 21, lineHeight: 26 }]}>
                {me?.displayName}
              </Text>
              <View style={{ height: 8 }} />
              <Fact value={stats.places} label={stats.places === 1 ? 'place' : 'places'} />
              <Fact value={stats.districts} label="of 9 districts" />
              <Fact value={stats.days} label={stats.days === 1 ? 'day out' : 'days out'} />
              {stats.since ? (
                <Text variant="caption" style={{ color: 'rgba(255,255,255,0.75)', marginTop: 6 }}>
                  Since {stampDate(stats.since)}
                </Text>
              ) : null}
            </View>
            <IslandMap
              spots={spots}
              discoveredIds={discoveredIds}
              width={Math.min(170, width * 0.37)}
              colors={{ land: 'rgba(255,255,255,0.14)', border: 'rgba(255,255,255,0.25)' }}
            />
          </LinearGradient>
        }
        renderItem={({ item }) => <Page page={item} cell={cell} />}
        ListEmptyComponent={
          <View style={[styles.page, { alignItems: 'center', gap: 12, paddingVertical: 32 }]}>
            <Ionicons name="footsteps-outline" size={30} color={PAPER_TEXT} />
            <Text style={{ color: PAPER_TEXT, textAlign: 'center' }}>
              Your first stamp is waiting. Go to any place on the map and unlock it when you get there.
            </Text>
            <Button title="Find a place near me" onPress={() => router.navigate('/(tabs)')} />
          </View>
        }
        ListFooterComponent={
          stats.places ? (
            <Button
              title="Share my island"
              variant="secondary"
              onPress={() => router.push('/share')}
              icon={<Ionicons name="share-outline" size={18} color={theme.colors.text} />}
            />
          ) : undefined
        }
      />
    </View>
  );
}

function Fact({ value, label }: { value: number; label: string }) {
  return (
    <Text style={{ color: palette.white }}>
      <Text variant="heading" style={{ color: palette.white, fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>{' '}
      {label}
    </Text>
  );
}

function Page({ page, cell }: { page: PassportPage; cell: number }) {
  return (
    <View style={styles.page}>
      <Text variant="title" style={{ color: PAPER_TEXT, fontSize: 21, paddingHorizontal: 8 }}>
        {page.title}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {page.stamps.map(({ spot, date }) => (
          <Pressable
            key={spot.id}
            onPress={() => router.push(spotHref(spot.id))}
            accessibilityRole="button"
            accessibilityLabel={`${spot.name}, discovered ${stampDate(date)}`}
            style={({ pressed }) => ({ width: cell, alignItems: 'center', gap: 4, paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
            <Stamp spot={spot} date={date} size={cell - 12} />
            <Text variant="caption" numberOfLines={2} style={{ color: PAPER_TEXT, fontSize: 12, lineHeight: 15, textAlign: 'center', paddingHorizontal: 4 }}>
              {spot.name}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 20, borderRadius: 24 },
  page: { backgroundColor: PAPER, borderRadius: 24, padding: 12, paddingTop: 18, gap: 8 },
});
