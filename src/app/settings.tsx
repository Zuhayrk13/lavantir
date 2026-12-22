import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuthActions, useSession } from '@/data/hooks';
import { usePrefs, type LightMode } from '@/data/prefs';
import { LIGHT_LABEL, LIGHT_ORDER } from '@/features/map/mapStyles';
import { isDemoMode } from '@/data/supabase/config';
import { haptics } from '@/lib/haptics';
import { Avatar, Card, Segmented, Text, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';
import { goBack } from '@/lib/goBack';
import { androidAppUrl } from '@/lib/androidApp';

type IconName = ComponentProps<typeof Ionicons>['name'];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text variant="label" color="textMuted" style={{ paddingHorizontal: 4 }}>
        {title}
      </Text>
      <Card style={{ padding: 0 }}>{children}</Card>
    </View>
  );
}

function Row({
  icon,
  title,
  subtitle,
  right,
  onPress,
  danger,
  last,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?(): void;
  danger?: boolean;
  last?: boolean;
}) {
  const theme = useTheme();
  const color = danger ? theme.colors.accent : theme.colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.row,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
        pressed && { opacity: 0.6 },
      ]}>
      <View style={[styles.icon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, color: danger ? theme.colors.accent : theme.colors.text }}>{title}</Text>
        {subtitle ? (
          <Text variant="caption" color="textMuted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} /> : null)}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const user = useSession((s) => s.user);
  const { signOut } = useAuthActions();
  const prefs = usePrefs();

  const appUrl = androidAppUrl();

  // Without these an off switch is invisible in dark mode.
  const switchColors = {
    trackColor: { true: theme.colors.primary, false: theme.dark ? '#4A5555' : '#C2CACA' },
    thumbColor: '#FFFFFF',
    ...(Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : null),
  };

  const toggle = (key: 'orbit' | 'haptics') => (value: boolean) => {
    prefs.set(key, value);
    if (value) haptics.select();
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 8, borderColor: theme.colors.border }]}>
        <Pressable onPress={goBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={theme.colors.text} />
        </Pressable>
        <Text variant="heading">Settings</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 24, paddingBottom: insets.bottom + 40 }}>
        {user ? (
          <Pressable onPress={() => router.push('/edit-profile')}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Avatar user={user} size={52} />
              <View style={{ flex: 1 }}>
                <Text variant="heading" numberOfLines={2}>
                  {user.displayName}
                </Text>
                <Text variant="caption" color="textMuted" numberOfLines={1} ellipsizeMode="middle">
                  {user.email}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
            </Card>
          </Pressable>
        ) : null}

        <View style={{ gap: 8 }}>
          <Text variant="label" color="textMuted" style={{ paddingHorizontal: 4 }}>
            Appearance
          </Text>
          <Segmented
            options={[
              { key: 'system', label: 'Auto' },
              { key: 'light', label: 'Light' },
              { key: 'dark', label: 'Dark' },
            ]}
            value={prefs.themeMode}
            onChange={(v) => prefs.set('themeMode', v)}
          />
        </View>

        <View style={{ gap: 8 }}>
          <Text variant="label" color="textMuted" style={{ paddingHorizontal: 4 }}>
            Map style
          </Text>
          <Segmented
            options={[
              { key: 'standard', label: '3D map' },
              { key: 'satellite', label: 'Satellite' },
            ]}
            value={prefs.mapStyle}
            onChange={(v) => prefs.set('mapStyle', v)}
          />
        </View>

        <View style={{ gap: 8 }}>
          <Text variant="label" color="textMuted" style={{ paddingHorizontal: 4 }}>
            Map lighting
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {LIGHT_ORDER.map((l: LightMode) => {
              const active = prefs.lightMode === l;
              return (
                <Pressable
                  key={l}
                  onPress={() => {
                    haptics.select();
                    prefs.set('lightMode', l);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                      borderColor: active ? theme.colors.primary : theme.colors.border,
                    },
                  ]}>
                  <Text variant="caption" style={{ color: active ? theme.colors.onPrimary : theme.colors.text }}>
                    {l === 'auto' ? 'Live (Mauritius time)' : LIGHT_LABEL[l]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Section title="Experience">
          <Row
            icon="sync-outline"
            title="Orbit camera"
            subtitle="Slowly circle around a spot after flying to it"
            right={<Switch value={prefs.orbit} onValueChange={toggle('orbit')} {...switchColors} />}
          />
          <Row
            icon="pulse-outline"
            title="Haptics"
            subtitle="Small vibrations when you tap"
            right={<Switch value={prefs.haptics} onValueChange={toggle('haptics')} {...switchColors} />}
            last
          />
        </Section>

        <Section title="Account">
          <Row icon="create-outline" title="Edit profile" onPress={() => router.push('/edit-profile')} />
          <Row icon="add-circle-outline" title="Spots you added" onPress={() => router.push('/my-spots')} />
          <Row icon="ban-outline" title="Blocked people" onPress={() => router.push('/blocked')} />
          <Row
            icon="log-out-outline"
            title="Log out"
            danger
            last={isDemoMode()}
            onPress={() =>
              Alert.alert('Log out?', isDemoMode() ? 'Your discoveries stay saved on this phone.' : 'Your discoveries stay saved in your account.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Log out', style: 'destructive', onPress: () => signOut() },
              ])
            }
          />
          {isDemoMode() ? null : (
            <Row icon="trash-outline" title="Delete account" danger last onPress={() => router.push('/delete-account')} />
          )}
        </Section>

        {user?.isAdmin ? (
          <Section title="Admin">
            <Row
              icon="shield-checkmark-outline"
              title="Review queue"
              subtitle="New spots, restaurants, reported posts and imported places to check"
              onPress={() => router.push('/admin')}
              last
            />
          </Section>
        ) : null}

        <Section title="About">
          {appUrl ? (
            <Row icon="logo-android" title="Get the Android app" subtitle="Also works without signal" onPress={() => Linking.openURL(appUrl)} />
          ) : null}
          <Row icon="information-circle-outline" title="Laventir" subtitle={`Version ${Constants.expoConfig?.version ?? '1.0.0'} · "adventure" in Kreol`} />
          <Row icon="image-outline" title="Spot photos" subtitle="Aerial imagery © Mapbox © Maxar" />
          <Row icon="location-outline" title="Places" subtitle="© OpenStreetMap contributors" />
          {isDemoMode() ? (
            <Row icon="cloud-offline-outline" title="Demo mode" subtitle="Not connected to the online database. Everything stays on this phone." last />
          ) : (
            <Row icon="restaurant-outline" title="Restaurants" subtitle="Suggested by explorers and checked by admins" last />
          )}
        </Section>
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
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
});
