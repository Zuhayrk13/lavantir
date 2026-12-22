import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import type { Spot } from '@/data/types';
import { isOffshore } from '@/lib/regions';
import { clock, planStart, sunTimes } from '@/lib/sun';
import { Card, SelectChip, Text, useTheme } from '@/ui';

type Tip = { icon: ComponentProps<typeof Ionicons>['name']; text: string };

/** What is worth knowing before this kind of trip. Empty for an easy stroll. */
export function tipsFor(spot: Pick<Spot, 'category' | 'difficulty' | 'coordinate'>, now: Date): Tip[] {
  const tips: Tip[] = [];
  const { at, tomorrow } = planStart(now);
  const sunset = clock(sunTimes(at).sunset);
  if (isOffshore(spot.coordinate)) tips.push({ icon: 'boat-outline', text: 'You need a boat to get there. Agree on the time back before you leave.' });
  if (spot.difficulty !== 'easy' || spot.category === 'hike') {
    tips.push({ icon: 'moon-outline', text: `Be back before dark: sunset is at ${sunset} ${tomorrow ? 'tomorrow' : 'today'}.` });
    tips.push({ icon: 'people-outline', text: 'Tell someone where you are going, and take water and a charged phone.' });
  }
  if (spot.category === 'waterfall' || spot.category === 'hike') {
    tips.push({ icon: 'rainy-outline', text: 'Paths are slippery after rain, and rivers can rise quickly. Turn back if in doubt.' });
  }
  if (tips.length) tips.push({ icon: 'cloud-offline-outline', text: 'No signal there? Unlock it anyway: it is sent when you are back online.' });
  return tips;
}

/** Safety for hikes, waterfalls and islets, with the numbers to call. */
export function BeforeYouGo({ spot }: { spot: Spot }) {
  const theme = useTheme();
  const [now] = useState(() => new Date());
  const tips = tipsFor(spot, now);
  if (!tips.length) return null;
  return (
    <Card style={{ gap: 12 }}>
      <Text variant="heading" style={{ fontSize: 16 }}>
        Before you go
      </Text>
      {tips.map((t) => (
        <View key={t.icon} style={{ flexDirection: 'row', gap: 12 }}>
          <Ionicons name={t.icon} size={18} color={theme.colors.primary} style={{ marginTop: 1 }} />
          <Text variant="caption" style={{ flex: 1 }}>
            {t.text}
          </Text>
        </View>
      ))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <SelectChip label="Ambulance 114" icon="call-outline" selected={false} onPress={() => Linking.openURL('tel:114')} />
        <SelectChip label="Police 999" icon="call-outline" selected={false} onPress={() => Linking.openURL('tel:999')} />
      </View>
    </Card>
  );
}
