import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMySubmissions } from '@/data/hooks';
import type { ReviewStatus } from '@/data/types';
import { CATEGORY_SINGULAR } from '@/lib/categories';
import { spotHref } from '@/lib/routes';
import { Button, Card, SpotImage, Text, useTheme } from '@/ui';
import { goBack } from '@/lib/goBack';

const STATUS: Record<ReviewStatus, { label: string; icon: 'hourglass-outline' | 'checkmark-circle' | 'close-circle' }> = {
  pending: { label: 'Waiting for approval', icon: 'hourglass-outline' },
  approved: { label: 'Live on the map', icon: 'checkmark-circle' },
  rejected: { label: 'Not approved', icon: 'close-circle' },
};

/** The spots you added and what happened to them. */
export default function MySpotsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data: spots = [], loading } = useMySubmissions();

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 8, borderColor: theme.colors.border }]}>
        <Pressable onPress={goBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={theme.colors.text} />
        </Pressable>
        <Text variant="heading">Spots you added</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 40 }}>
        {!loading && !spots.length ? (
          <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
            <Ionicons name="add-circle-outline" size={36} color={theme.colors.primary} />
            <Text variant="heading">Know a hidden gem?</Text>
            <Text color="textMuted" style={{ textAlign: 'center' }}>
              Add a place you love so others can find it too.
            </Text>
            <Button title="Add a spot" onPress={() => router.push('/submit-spot')} />
          </Card>
        ) : null}
        {spots.map((s) => {
          const status = STATUS[s.status ?? 'approved'];
          const color = s.status === 'rejected' ? theme.colors.accent : theme.colors.primary;
          return (
            <Pressable key={s.id} onPress={() => s.status !== 'rejected' && router.push(spotHref(s.id))}>
              <Card style={{ flexDirection: 'row', gap: 12, padding: 10, alignItems: 'center' }}>
                <SpotImage spot={s} height={72} width={72} radius={12} style={{ width: 72 }} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="heading" style={{ fontSize: 15 }}>
                    {s.name}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {CATEGORY_SINGULAR[s.category]} · {s.region}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name={status.icon} size={14} color={color} />
                    <Text variant="caption" style={{ color }}>
                      {status.label}
                    </Text>
                  </View>
                  {s.status === 'rejected' && s.rejectionReason ? (
                    <Text variant="caption" color="textMuted">
                      “{s.rejectionReason}”
                    </Text>
                  ) : null}
                </View>
              </Card>
            </Pressable>
          );
        })}
      </ScrollView>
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
});
