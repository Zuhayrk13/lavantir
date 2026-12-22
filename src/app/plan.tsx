import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMyDiscoveries, useSpots, useUserList } from '@/data/hooks';
import type { Difficulty, LngLat, SpotCategory } from '@/data/types';
import { useUserLocation } from '@/features/map/useUserLocation';
import { CATEGORY_LABEL, CATEGORY_ORDER } from '@/lib/categories';
import { toggled } from '@/lib/challenges';
import { dayPlan, mapsUrl, planSeed, type PlanStop } from '@/lib/dayPlan';
import { isInMauritius } from '@/lib/geo';
import { haptics } from '@/lib/haptics';
import { spotHref } from '@/lib/routes';
import { clock, planStart, sunTimes } from '@/lib/sun';
import { BackHeader, Button, Card, CATEGORY_ICONS, Segmented, SelectChip, SpotImage, Text, useTheme } from '@/ui';

/** For planning from abroad, or a day that starts somewhere else. */
const TOWNS: { name: string; at: LngLat }[] = [
  { name: 'Port Louis', at: [57.503, -20.162] },
  { name: 'Grand Baie', at: [57.58, -20.013] },
  { name: 'Flic en Flac', at: [57.365, -20.275] },
  { name: 'Curepipe', at: [57.526, -20.316] },
  { name: 'Mahébourg', at: [57.7, -20.408] },
  { name: 'Belle Mare', at: [57.768, -20.19] },
];
const HOURS = { '2': 2, '4': 4, '8': 8 } as const;

const duration = (minutes: number) => {
  // To the nearest 5 minutes: these are estimates and should not look exact.
  const m = Math.round(minutes / 5) * 5;
  const h = Math.floor(m / 60);
  return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
};

/** A round trip of new places that fits in the time you have. */
export default function PlanScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data: spots = [] } = useSpots();
  const { discoveredIds } = useMyDiscoveries();
  const saved = useUserList('saved');
  const { coordinate } = useUserLocation();
  const here = coordinate && isInMauritius(coordinate) ? coordinate : null;

  const [now] = useState(() => new Date());
  const [shuffle, setShuffle] = useState(0);
  const [hours, setHours] = useState<keyof typeof HOURS>('4');
  const [effort, setEffort] = useState<Difficulty>('moderate');
  const [freeOnly, setFreeOnly] = useState(false);
  const [categories, setCategories] = useState<Set<SpotCategory>>(new Set());
  const [town, setTown] = useState<string | null>(null);

  const start = planStart(now);
  const { sunset } = sunTimes(start.at);
  const daylight = (sunset.getTime() - start.at.getTime()) / 3_600_000;
  const time = Math.min(HOURS[hours], daylight);
  const shortened = time < HOURS[hours];

  const from = TOWNS.find((t) => t.name === town) ?? (here ? null : TOWNS[0]);
  // Rounded to about 100 m, so the plan does not change while you walk to the car.
  const lng = Math.round((from?.at ?? here!)[0] * 1000) / 1000;
  const lat = Math.round((from?.at ?? here!)[1] * 1000) / 1000;
  const plan = useMemo(
    () =>
      dayPlan(spots, discoveredIds, saved.ids, {
        start: [lng, lat],
        hours: time,
        maxDifficulty: effort,
        freeOnly,
        categories,
        seed: planSeed(now) + shuffle * 7919,
      }),
    [spots, discoveredIds, saved.ids, lng, lat, time, effort, freeOnly, categories, now, shuffle],
  );

  const back = new Date(start.at.getTime() + plan.totalMinutes * 60_000);
  const arrivals = plan.stops.map((_, i) =>
    plan.stops.slice(0, i + 1).reduce((t, s, j) => t + s.driveMinutes + (j < i ? s.visitMinutes : 0), 0),
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <BackHeader title="Plan my day" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: insets.bottom + 32 }}>
        <View style={{ gap: 8 }}>
          <Text variant="label" color="textMuted">
            How much time?
          </Text>
          <Segmented
            options={[
              { key: '2', label: '2 hours' },
              { key: '4', label: 'Half a day' },
              { key: '8', label: 'All day' },
            ]}
            value={hours}
            onChange={setHours}
          />
        </View>
        <View style={{ gap: 8 }}>
          <Text variant="label" color="textMuted">
            How active?
          </Text>
          <Segmented
            options={[
              { key: 'easy', label: 'Easy' },
              { key: 'moderate', label: 'Some walking' },
              { key: 'hard', label: 'Hard hikes' },
            ]}
            value={effort}
            onChange={setEffort}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
          <SelectChip label="Free entry" icon="happy-outline" selected={freeOnly} onPress={() => setFreeOnly((v) => !v)} />
          {CATEGORY_ORDER.map((c) => (
            <SelectChip
              key={c}
              label={CATEGORY_LABEL[c]}
              icon={CATEGORY_ICONS[c]}
              selected={categories.has(c)}
              onPress={() => setCategories((s) => toggled(s, c))}
            />
          ))}
        </ScrollView>
        <View style={{ gap: 8 }}>
          <Text variant="label" color="textMuted">
            Starting from
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
            {here ? <SelectChip label="Where I am" icon="navigate-outline" selected={!from} onPress={() => setTown(null)} /> : null}
            {TOWNS.map((t) => (
              <SelectChip key={t.name} label={t.name} selected={from?.name === t.name} onPress={() => setTown(t.name)} />
            ))}
          </ScrollView>
        </View>

        {plan.stops.length ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text variant="title" style={{ fontSize: 24 }}>
                  {plan.stops.length} {plan.stops.length === 1 ? 'place' : 'places'}, about {duration(plan.totalMinutes)}
                </Text>
                <Text variant="caption" color="textMuted">
                  {start.tomorrow ? 'Tomorrow from' : 'From'} {clock(start.at)}, back around {clock(back)} · sunset {clock(sunset)}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  haptics.light();
                  setShuffle((n) => n + 1);
                }}
                accessibilityRole="button"
                accessibilityLabel="Suggest another plan"
                style={({ pressed }) => [
                  styles.shuffle,
                  { borderColor: theme.colors.border, backgroundColor: theme.colors.surface, opacity: pressed ? 0.6 : 1 },
                ]}>
                <Ionicons name="shuffle" size={22} color={theme.colors.primary} />
              </Pressable>
            </View>

            {shortened ? (
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <Ionicons name="moon-outline" size={16} color={theme.colors.textMuted} />
                <Text variant="caption" color="textMuted" style={{ flex: 1 }}>
                  Kept shorter so you are back before dark.
                </Text>
              </View>
            ) : null}

            <View>
              {plan.stops.map((stop, i) => (
                <Animated.View key={stop.spot.id} entering={FadeInDown.delay(i * 60).duration(300)}>
                  <Leg icon="car-outline" text={`about ${duration(stop.driveMinutes)}`} />
                  <Stop stop={stop} number={i + 1} at={clock(new Date(start.at.getTime() + arrivals[i] * 60_000))} saved={saved.ids.has(stop.spot.id)} />
                </Animated.View>
              ))}
              <Leg icon="car-outline" text={`about ${duration(plan.backMinutes)} back${from ? ` to ${from.name}` : ''}`} />
            </View>

            <Button
              title="Open the route in Google Maps"
              onPress={() => Linking.openURL(mapsUrl(plan.stops.map((s) => s.spot)))}
              icon={<Ionicons name="navigate" size={18} color={theme.colors.onPrimary} />}
            />
            <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
              Times are estimates. Check opening hours and the weather before you go.
            </Text>
          </>
        ) : spots.length ? (
          <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
            <Ionicons name="map-outline" size={32} color={theme.colors.primary} />
            <Text variant="heading">Nothing fits this time</Text>
            <Text color="textMuted" style={{ textAlign: 'center' }}>
              Try more time, fewer filters or another starting point.
            </Text>
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Leg({ icon, text }: { icon: 'car-outline'; text: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 }}>
      <View style={{ width: 30, alignItems: 'center' }}>
        <View style={{ width: 2, height: 26, borderRadius: 1, backgroundColor: theme.colors.border }} />
      </View>
      <Ionicons name={icon} size={14} color={theme.colors.textMuted} />
      <Text variant="caption" color="textMuted">
        {text}
      </Text>
    </View>
  );
}

function Stop({ stop: { spot, visitMinutes }, number, at, saved }: { stop: PlanStop; number: number; at: string; saved: boolean }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => router.push(spotHref(spot.id))}
      accessibilityRole="button"
      accessibilityLabel={`Stop ${number}, ${spot.name}, around ${at}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.7 : 1 })}>
      <View style={[styles.number, { backgroundColor: theme.colors.primary }]}>
        <Text variant="caption" style={{ color: theme.colors.onPrimary, fontFamily: theme.type.heading.fontFamily }}>
          {number}
        </Text>
      </View>
      <Card style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 }}>
        <SpotImage spot={spot} height={58} width={58} radius={14} style={{ width: 58 }} zoom={15.6} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text variant="heading" numberOfLines={1} style={{ fontSize: 15, flexShrink: 1 }}>
              {spot.name}
            </Text>
            {saved ? <Ionicons name="bookmark" size={13} color={theme.colors.accent} accessibilityLabel="Saved" /> : null}
          </View>
          <Text variant="caption" color="textMuted">
            Around {at} · stay {duration(visitMinutes)}
            {spot.entryFee === 'paid' ? ' · entry fee' : ''}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -16, flexGrow: 0 },
  chips: { gap: 8, paddingHorizontal: 16 },
  shuffle: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  number: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
