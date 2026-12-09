import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Spot } from '@/data/types';
import { Text, useTheme } from '@/ui';

export function MapOverlay({
  spots,
  discoveredCount,
  onPickSpot,
  onRecenter,
}: {
  spots: Spot[];
  discoveredCount: number;
  onPickSpot(spot: Spot): void;
  onRecenter(): void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return spots.filter((s) => s.name.toLowerCase().includes(q) || s.region.toLowerCase().includes(q)).slice(0, 6);
  }, [query, spots]);
  const tint = theme.dark ? 'dark' : 'light';

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 8, paddingHorizontal: 16 }]}>
      <View style={styles.row}>
        <BlurView intensity={80} tint={tint} style={[styles.pill, styles.search, { borderColor: theme.colors.border }]}>
          <Ionicons name="search" size={18} color={theme.colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search spots"
            placeholderTextColor={theme.colors.textMuted}
            style={[theme.type.body, { flex: 1, color: theme.colors.text, paddingVertical: 0 }]}
            returnKeyType="search"
          />
        </BlurView>
        <BlurView intensity={80} tint={tint} style={[styles.pill, { borderColor: theme.colors.border }]}>
          <Ionicons name="compass" size={16} color={theme.colors.primary} />
          <Text variant="caption">
            {discoveredCount}/{spots.length}
          </Text>
        </BlurView>
      </View>
      {matches.length > 0 ? (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)}>
          <BlurView intensity={90} tint={tint} style={[styles.results, { borderColor: theme.colors.border }]}>
            {matches.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => {
                  setQuery('');
                  onPickSpot(s);
                }}
                style={styles.result}>
                <Text variant="heading" style={{ fontSize: 15 }}>
                  {s.name}
                </Text>
                <Text variant="caption" color="textMuted">
                  {s.region}
                </Text>
              </Pressable>
            ))}
          </BlurView>
        </Animated.View>
      ) : null}
      <View style={{ flex: 1 }} pointerEvents="none" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Show the whole island"
        onPress={onRecenter}
        style={{ alignSelf: 'flex-end', marginBottom: insets.bottom + 96 }}>
        <BlurView intensity={80} tint={tint} style={[styles.round, { borderColor: theme.colors.border }]}>
          <Ionicons name="earth" size={22} color={theme.colors.text} />
        </BlurView>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  search: { flex: 1 },
  results: { marginTop: 8, borderRadius: 20, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, paddingVertical: 6 },
  result: { paddingHorizontal: 16, paddingVertical: 10 },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
});
