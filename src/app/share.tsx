import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type Svg from 'react-native-svg';

import { useMyDiscoveries, useSession, useSpots } from '@/data/hooks';
import { CARD, ShareCard } from '@/features/island/ShareCard';
import { shareSvg } from '@/features/island/shareImage';
import { BackHeader, Button, Text, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';
import { goBack } from '@/lib/goBack';
import { useContentWidth } from '@/ui/layout';

/** Your island as a picture to send or post. With ?spot= it shows that place's stamp too. */
export default function ShareScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const width = useContentWidth();
  const { spot: spotId } = useLocalSearchParams<{ spot?: string }>();
  const me = useSession((s) => s.user);
  const { data: spots = [] } = useSpots();
  const { discoveredIds, dates } = useMyDiscoveries();
  const card = useRef<Svg>(null);
  const [busy, setBusy] = useState(false);
  const spot = spots.find((s) => s.id === spotId);
  const date = spot && dates.get(spot.id);
  // Fits small phones too, where the height is what limits it.
  const cardWidth = Math.min(width - 48, ((height - insets.top - insets.bottom - 260) * CARD.width) / CARD.height);

  const share = async () => {
    if (!card.current) return;
    setBusy(true);
    try {
      await shareSvg(card.current, 'laventir');
    } catch (e) {
      Alert.alert('Could not share', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <BackHeader title="Share" modal />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        {spots.length ? (
          <Animated.View entering={ZoomIn.springify().damping(16)} style={{ borderRadius: 22, overflow: 'hidden' }}>
            <ShareCard
              ref={card}
              width={cardWidth}
              spots={spots}
              discoveredIds={discoveredIds}
              name={me?.displayName.split(' ')[0] ?? 'My'}
              stamp={spot && date ? { spot, date } : undefined}
            />
          </Animated.View>
        ) : null}
        <Text variant="caption" color="textMuted" style={{ textAlign: 'center', paddingHorizontal: 32 }}>
          Shows the places you discovered, not where you are now.
        </Text>
      </View>
      <View style={{ padding: 20, paddingBottom: insets.bottom + 20, gap: 10 }}>
        <Button
          title="Share picture"
          onPress={share}
          loading={busy}
          disabled={!spots.length}
          icon={<Ionicons name="share-outline" size={18} color={theme.colors.onPrimary} />}
        />
        <Button title="Done" variant="ghost" onPress={goBack} />
      </View>
    </View>
  );
}
