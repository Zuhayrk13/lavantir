import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAllSponsored, useMyDiscoveries, useSession, useSponsoredActions, useSpots } from '@/data/hooks';
import { isDemoMode } from '@/data/supabase/config';
import type { SponsoredAction, SponsoredReport } from '@/data/types';
import { TextField } from '@/features/auth/TextField';
import { PlacePicker } from '@/features/challenges/PlacePicker';
import { SponsoredCard } from '@/features/sponsored/SponsoredCard';
import { goBack } from '@/lib/goBack';
import { haptics } from '@/lib/haptics';
import { persistPhoto, pickPhoto } from '@/lib/photos';
import { ACTION_ORDER, ACTIONS, addDays, cleanTarget, mauritiusDay, showDay, sponsoredStatus } from '@/lib/sponsored';
import { BackHeader, Button, EmptyScreen, SelectChip, Text, toast, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';

type IconName = ComponentProps<typeof SelectChip>['icon'];

const LENGTHS = [
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
];

/** Admins add or change an ad. */
export default function EditSponsoredScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const me = useSession((s) => s.user);
  const { data: ads, loading, error } = useAllSponsored();
  if (!me?.isAdmin) return <EmptyScreen message="Only admins can open this page." />;
  if (!id) return <SponsoredForm />;
  const ad = ads?.find((a) => a.id === id);
  if (!ad) return <EmptyScreen loading={loading} message={error?.message ?? 'This ad does not exist any more.'} />;
  // Keyed so the form starts from this ad's current values.
  return <SponsoredForm key={ad.id} ad={ad} />;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      {children}
    </View>
  );
}

function SponsoredForm({ ad }: { ad?: SponsoredReport }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data: spots = [] } = useSpots();
  const { discoveredIds } = useMyDiscoveries();
  const { save } = useSponsoredActions();
  const [today] = useState(() => mauritiusDay());
  // A finished ad starts over; one that still runs keeps its dates unless they are changed.
  const again = !!ad && sponsoredStatus(ad) === 'over';
  const [businessName, setBusinessName] = useState(ad?.businessName ?? '');
  const [body, setBody] = useState(ad?.body ?? '');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [action, setAction] = useState<SponsoredAction>(ad?.action ?? 'whatsapp');
  const [target, setTarget] = useState(ad?.target ?? '');
  const [spotId, setSpotId] = useState(ad?.spotId);
  const [startsOn, setStartsOn] = useState(ad && !again ? ad.startsOn : today);
  /** Null: keep the end date it has. */
  const [days, setDays] = useState<number | null>(ad && !again ? null : 30);
  const [picking, setPicking] = useState(false);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);

  const endsOn = days === null ? ad!.endsOn : addDays(startsOn, days - 1);
  const phone = ACTIONS[action].phone;
  const cleaned = cleanTarget(action, target);
  const photo = photoUri ?? ad?.photoUrl;
  const near = spots.find((s) => s.id === spotId)?.name;
  const problems = {
    name: businessName.trim().length < 2 ? 'Write the name of the business.' : null,
    body: body.trim() ? null : 'Write a short text.',
    photo: photo ? null : 'Add a photo.',
    target: cleaned ? null : phone ? 'Write a phone number, like 5123 4567.' : 'Write a web address that starts with https://',
    dates: endsOn < startsOn ? 'It would end before it starts. Choose how long it runs.' : null,
  };
  const shown = (key: keyof typeof problems) => (checked ? problems[key] : null);

  const starts = [
    ...(ad && !again ? [{ label: showDay(ad.startsOn), day: ad.startsOn }] : []),
    { label: 'Today', day: today },
    { label: 'Tomorrow', day: addDays(today, 1) },
    { label: 'In a week', day: addDays(today, 7) },
  ].filter((s, i, all) => all.findIndex((x) => x.day === s.day) === i);

  const addPhoto = async () => {
    const result = await pickPhoto('library');
    if (result && 'uri' in result) setPhotoUri(result.uri);
  };

  const submit = async () => {
    setChecked(true);
    if (Object.values(problems).some(Boolean)) {
      haptics.warning();
      toast('Something is still missing', 'alert-circle-outline');
      return;
    }
    setSaving(true);
    try {
      await save(
        {
          businessName: businessName.trim(),
          body: body.trim(),
          // Demo mode keeps photos on the phone, so copy them out of the picker's temporary folder.
          photoUri: photoUri ? (isDemoMode() ? await persistPhoto(photoUri) : photoUri) : undefined,
          action,
          target: cleaned!,
          spotId,
          startsOn,
          endsOn,
        },
        ad?.id,
      );
      haptics.success();
      toast(ad ? 'Ad updated' : startsOn > today ? 'Ad planned' : 'Ad is live', 'megaphone-outline');
      goBack();
    } catch (e) {
      Alert.alert('Could not save the ad', e instanceof Error ? e.message : 'Please try again.');
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <BackHeader title={ad ? 'Edit sponsored post' : 'New sponsored post'} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 20, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <TextField label="Business" value={businessName} onChangeText={setBusinessName} maxLength={60} placeholder="Snack Chez Tantine" error={shown('name')} />
        <TextField
          label={`Text (${body.length}/200)`}
          value={body}
          onChangeText={setBody}
          maxLength={200}
          multiline
          placeholder="Fresh dholl puri every morning, five minutes from the beach."
          style={{ minHeight: 90, textAlignVertical: 'top' }}
          error={shown('body')}
        />
        <Field label="Photo">
          <Pressable
            onPress={addPhoto}
            accessibilityRole="button"
            accessibilityLabel={photo ? 'Change the photo' : 'Add a photo'}
            style={[styles.photo, { borderColor: shown('photo') ? theme.colors.accent : theme.colors.border, borderRadius: theme.radii.md }]}>
            {photo ? (
              <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <>
                <Ionicons name="image-outline" size={26} color={theme.colors.primary} />
                <Text variant="caption" color="textMuted">
                  Choose a photo
                </Text>
              </>
            )}
          </Pressable>
          {shown('photo') ? (
            <Text variant="caption" color="accent">
              {shown('photo')}
            </Text>
          ) : null}
        </Field>
        <Field label="Button">
          <View style={styles.chips}>
            {ACTION_ORDER.map((a) => (
              <SelectChip key={a} label={ACTIONS[a].label} icon={ACTIONS[a].icon as IconName} selected={a === action} onPress={() => setAction(a)} />
            ))}
          </View>
        </Field>
        <TextField
          label={phone ? 'Phone number' : 'Web address'}
          value={target}
          onChangeText={setTarget}
          keyboardType={phone ? 'phone-pad' : 'url'}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={300}
          placeholder={phone ? '5123 4567' : 'https://…'}
          error={shown('target')}
        />
        <Field label="Near which place?">
          <Text variant="caption" color="textMuted">
            It then also shows on the pages of places within 10 km. Without a place it only shows in the feed.
          </Text>
          <View style={styles.chips}>
            <SelectChip label={near ?? 'Choose a place'} icon="location-outline" selected={!!near} onPress={() => setPicking(true)} />
            {near ? <SelectChip label="Feed only" selected={false} onPress={() => setSpotId(undefined)} /> : null}
          </View>
        </Field>
        <Field label="Starts">
          <View style={styles.chips}>
            {starts.map((s) => (
              <SelectChip key={s.day} label={s.label} selected={s.day === startsOn} onPress={() => setStartsOn(s.day)} />
            ))}
          </View>
        </Field>
        <Field label="Runs for">
          <View style={styles.chips}>
            {ad && !again ? <SelectChip label={`Until ${showDay(ad.endsOn)}`} selected={days === null} onPress={() => setDays(null)} /> : null}
            {LENGTHS.map((l) => (
              <SelectChip key={l.days} label={l.label} selected={days === l.days} onPress={() => setDays(l.days)} />
            ))}
          </View>
          <Text variant="caption" color={problems.dates ? 'accent' : 'textMuted'}>
            {problems.dates ?? `${showDay(startsOn)} – ${showDay(endsOn)}, last day included`}
          </Text>
        </Field>
        {photo ? (
          <Field label="Preview">
            <SponsoredCard
              preview
              near={near}
              ad={{ id: 'preview', businessName: businessName.trim() || 'Business', body: body.trim() || 'Your text', photoUrl: photo, action, target: '' }}
            />
          </Field>
        ) : null}
        <Button title={ad && !again ? 'Save' : startsOn > today ? 'Plan this ad' : 'Publish'} onPress={submit} loading={saving} />
      </ScrollView>
      <PlacePicker
        visible={picking}
        spots={spots}
        discoveredIds={discoveredIds}
        selected={new Set(spotId ? [spotId] : [])}
        onToggle={(s) => setSpotId((now) => (now === s ? undefined : s))}
        onClose={() => setPicking(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  photo: { height: 180, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 6, overflow: 'hidden' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
