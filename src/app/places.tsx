import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, SectionList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMyDiscoveries, useSpots } from '@/data/hooks';
import type { Spot } from '@/data/types';
import { useUserLocation } from '@/features/map/useUserLocation';
import { PlaceRow } from '@/features/spot/PlaceRow';
import { distanceMeters, formatDistance } from '@/lib/geo';
import { haptics } from '@/lib/haptics';
import { districtProgress, type DistrictProgress } from '@/lib/regions';
import { spotHref } from '@/lib/routes';
import { BackHeader, Button, ProgressBar, Segmented, SelectChip, Text, useTheme } from '@/ui';

type Sort = 'district' | 'nearest' | 'name';
type Section = { key: string; district?: DistrictProgress; count: number; data: Spot[] };

/** Every place, by district with your progress, by distance or by name. */
export default function PlacesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, loading, error, refresh } = useSpots();
  const spots = useMemo(() => (data ?? []).filter((s) => (s.status ?? 'approved') === 'approved'), [data]);
  const { discoveredIds } = useMyDiscoveries();
  const here = useUserLocation().coordinate;
  const [sort, setSort] = useState<Sort>('district');
  const [freeOnly, setFreeOnly] = useState(false);
  const [hideFound, setHideFound] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const distanceTo = useMemo(
    () => new Map(here ? spots.map((s) => [s.id, distanceMeters(here, s.coordinate)]) : []),
    [spots, here],
  );
  const sections = useMemo((): Section[] => {
    const keep = (s: Spot) => (!freeOnly || s.entryFee === 'free') && (!hideFound || !discoveredIds.has(s.id));
    const byName = (a: Spot, b: Spot) => a.name.localeCompare(b.name);
    if (sort === 'district') {
      // Progress always counts every place in the district, whatever the filters show.
      return districtProgress(spots, discoveredIds)
        .map((d) => {
          const list = d.spots.filter(keep).sort(byName);
          return { key: d.name, district: d, count: list.length, data: open === d.name ? list : [] };
        })
        .filter((s) => s.count > 0);
    }
    const list = spots.filter(keep).sort(byName);
    if (sort === 'nearest') list.sort((a, b) => (distanceTo.get(a.id) ?? 0) - (distanceTo.get(b.id) ?? 0));
    return [{ key: 'all', count: list.length, data: list }];
  }, [spots, sort, freeOnly, hideFound, open, discoveredIds, distanceTo]);
  const shown = sections.reduce((sum, s) => sum + s.count, 0);
  const found = spots.filter((s) => discoveredIds.has(s.id)).length;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <BackHeader title="All places" />
      <View style={{ padding: 16, gap: 12 }}>
        <View style={{ gap: 6 }}>
          <Text variant="caption" color="textMuted">
            {found} of {spots.length} places discovered
          </Text>
          <ProgressBar value={found} total={spots.length} />
        </View>
        <Segmented
          options={[
            { key: 'district', label: 'District' },
            { key: 'nearest', label: 'Nearest' },
            { key: 'name', label: 'Name' },
          ]}
          value={sort}
          onChange={setSort}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <SelectChip label="Free entry" icon="happy-outline" selected={freeOnly} onPress={() => setFreeOnly((v) => !v)} />
          <SelectChip label="To discover" icon="lock-closed-outline" selected={hideFound} onPress={() => setHideFound((v) => !v)} />
        </View>
        {sort === 'nearest' && !here ? (
          <Text variant="caption" color="textMuted">
            Turn on location to sort by distance.
          </Text>
        ) : null}
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(s) => s.id}
        stickySectionHeadersEnabled={false}
        refreshing={loading && !!data}
        onRefresh={refresh}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        renderItem={({ item }) => {
          const d = distanceTo.get(item.id);
          return (
            <PlaceRow
              spot={item}
              discovered={discoveredIds.has(item.id)}
              distance={d === undefined ? null : formatDistance(d)}
              onPress={() => router.push(spotHref(item.id))}
            />
          );
        }}
        renderSectionHeader={({ section }) =>
          section.district ? (
            <DistrictHeader
              district={section.district}
              shown={section.count}
              open={open === section.key}
              onToggle={() => {
                haptics.select();
                setOpen((o) => (o === section.key ? null : section.key));
              }}
            />
          ) : null
        }
        ListFooterComponent={
          shown === 0 ? (
            <View style={{ padding: 24, gap: 12, alignItems: 'center' }}>
              <Text color="textMuted" style={{ textAlign: 'center' }}>
                {error ? error.message : loading ? 'Loading…' : 'No places match these filters.'}
              </Text>
              {error ? <Button title="Try again" variant="secondary" onPress={refresh} /> : null}
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

function DistrictHeader({
  district,
  shown,
  open,
  onToggle,
}: {
  district: DistrictProgress;
  /** Places left after filtering. */
  shown: number;
  open: boolean;
  onToggle(): void;
}) {
  const theme = useTheme();
  const { name, found, total, complete } = district;
  // Rounded down, so it only says 100% when every place is found.
  const percent = Math.floor((found / total) * 100);
  return (
    <View
      style={{
        marginHorizontal: 16,
        marginBottom: 10,
        borderRadius: theme.radii.lg,
        backgroundColor: theme.colors.surface,
        borderWidth: complete ? 1.5 : 0,
        borderColor: theme.colors.primary,
      }}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${name}, ${found} of ${total} places discovered, ${percent} percent`}
        style={{ padding: 16, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {complete ? <Ionicons name="ribbon" size={18} color={theme.colors.primary} /> : null}
          <Text variant="heading" style={{ flex: 1 }}>
            {name}
          </Text>
          <Text variant="heading" color={found ? 'primary' : 'textMuted'} style={{ fontSize: 15 }}>
            {percent}%
          </Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={theme.colors.textMuted} />
        </View>
        <ProgressBar value={found} total={total} />
        <Text variant="caption" color="textMuted">
          {found} of {total} discovered
          {shown !== total ? ` · showing ${shown}` : ''}
        </Text>
      </Pressable>
      {open ? (
        <Pressable
          onPress={() => router.navigate({ pathname: '/(tabs)', params: { district: name } })}
          accessibilityRole="button"
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 16,
            paddingBottom: 14,
            opacity: pressed ? 0.6 : 1,
          })}>
          <Ionicons name="map-outline" size={16} color={theme.colors.primary} />
          <Text variant="caption" color="primary">
            Show {name} on the map
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
