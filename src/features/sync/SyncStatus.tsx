import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';

import { useSpots } from '@/data/hooks';
import { useSyncStore } from '@/data/offline/syncStore';
import { palette, Text } from '@/ui';
import { Alert } from '@/ui/alert';

/** What the pill says, or null when there is nothing to tell. */
export function syncMessage(offline: boolean, pending: number): string | null {
  const waiting = `${pending} ${pending === 1 ? 'unlock' : 'unlocks'}`;
  if (pending) return offline ? `${waiting} saved, sent when you have signal` : `Sending ${waiting}…`;
  return offline ? 'Offline: showing saved places' : null;
}

/** A small note on the map while there is no signal or unlocks still have to be sent. */
export function SyncStatus({ top }: { top: number }) {
  const { offline, pending } = useSyncStore();
  const message = syncMessage(offline, pending);
  if (!message) return null;
  return (
    <Animated.View entering={FadeInUp.duration(250)} exiting={FadeOutUp.duration(200)} style={[styles.wrap, { top }]} pointerEvents="none">
      <View style={styles.pill} accessibilityLiveRegion="polite">
        <Ionicons name={pending && !offline ? 'cloud-upload-outline' : 'cloud-offline-outline'} size={14} color={palette.white} />
        <Text variant="caption" style={{ color: palette.white }}>
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}

/** Explains when the database refused an unlock that was made without signal. Shown once, wherever you are. */
export function RejectedUnlocks() {
  const rejected = useSyncStore((s) => s.rejected);
  const { data: spots } = useSpots();
  useEffect(() => {
    if (!rejected || !spots) return;
    const names = rejected.spotIds.map((id) => spots.find((s) => s.id === id)?.name ?? 'a place').join(', ');
    Alert.alert(`Could not count ${names}`, rejected.message);
    useSyncStore.setState({ rejected: null });
  }, [rejected, spots]);
  return null;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'flex-start' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(18,23,23,0.82)',
  },
});
