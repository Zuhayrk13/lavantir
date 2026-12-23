import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import type { ComponentProps, ComponentRef } from 'react';
import { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import type { SponsoredPost } from '@/data/types';
import { ACTIONS, targetUrl } from '@/lib/sponsored';
import { Button, Card, OptionsSheet, Text, toast, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';

import { hideAd, useCountAd, useSeen } from './useSponsored';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** An ad from a local business. `compact`: for place pages. `preview`: for the admin form, counts nothing. */
export function SponsoredCard({
  ad,
  near,
  compact = false,
  preview = false,
}: {
  ad: Pick<SponsoredPost, 'id' | 'businessName' | 'body' | 'photoUrl' | 'action' | 'target'>;
  /** Name of the place it is near. */
  near?: string;
  compact?: boolean;
  preview?: boolean;
}) {
  const theme = useTheme();
  const box = useRef<ComponentRef<typeof View>>(null);
  const [menu, setMenu] = useState(false);
  const count = useCountAd();
  const action = ACTIONS[ad.action];
  useSeen(box, () => count(ad.id, false), !preview);

  const open = () => {
    if (preview) return;
    void count(ad.id, true);
    Linking.openURL(targetUrl(ad)).catch(() => Alert.alert('Could not open it', ad.target));
  };

  const label = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={[styles.tag, { borderColor: theme.colors.textMuted }]}>
        <Text variant="caption" color="textMuted" style={{ fontSize: 11, lineHeight: 14 }}>
          Sponsored
        </Text>
      </View>
      {near ? (
        <Text variant="caption" color="textMuted" numberOfLines={1} style={{ flexShrink: 1 }}>
          Near {near}
        </Text>
      ) : null}
    </View>
  );
  const more = (
    <Pressable onPress={() => setMenu(true)} disabled={preview} hitSlop={12} accessibilityRole="button" accessibilityLabel="More about this ad">
      <Ionicons name="ellipsis-horizontal" size={20} color={theme.colors.textMuted} />
    </Pressable>
  );
  const button = (
    <Button
      title={action.label}
      variant="secondary"
      onPress={open}
      icon={<Ionicons name={action.icon as IconName} size={18} color={theme.colors.text} />}
    />
  );

  return (
    <View ref={box} collapsable={false}>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <View style={[styles.header, compact && { alignItems: 'flex-start' }]}>
          {compact ? (
            <Image source={{ uri: ad.photoUrl }} style={styles.thumb} contentFit="cover" transition={200} />
          ) : (
            <View style={[styles.icon, { backgroundColor: `${theme.colors.primary}1F` }]}>
              <Ionicons name="storefront-outline" size={19} color={theme.colors.primary} />
            </View>
          )}
          <View style={{ flex: 1, gap: 3 }}>
            <Text variant="heading" numberOfLines={compact ? 2 : 1} style={{ fontSize: 15, lineHeight: 20 }}>
              {ad.businessName}
            </Text>
            {label}
          </View>
          {more}
        </View>
        {compact ? null : <Image source={{ uri: ad.photoUrl }} style={{ height: 240 }} contentFit="cover" transition={250} />}
        <View style={[styles.body, compact && { paddingTop: 0 }]}>
          <Text>{ad.body}</Text>
          {button}
        </View>
      </Card>
      <OptionsSheet
        visible={menu}
        onClose={() => setMenu(false)}
        options={[
          {
            label: 'Hide this ad',
            icon: 'eye-off-outline',
            onPress: () => {
              hideAd(ad.id);
              toast('You won’t see this ad again', 'eye-off-outline');
            },
          },
          {
            label: 'Why am I seeing this?',
            icon: 'information-circle-outline',
            onPress: () =>
              Alert.alert(
                'About sponsored posts',
                'These come from local businesses we work with, which helps keep Laventir free. They are chosen by place, not by who you are. We count how often an ad is seen and tapped, but not by whom.',
              ),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 72, height: 72, borderRadius: 14 },
  tag: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 5 },
  body: { padding: 14, gap: 12 },
});
