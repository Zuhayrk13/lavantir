import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useChallengeActions, useMyDiscoveries, useSpots } from '@/data/hooks';
import type { ChallengeGoal } from '@/data/types';
import { TextField } from '@/features/auth/TextField';
import { FriendPicker } from '@/features/challenges/FriendPicker';
import { PlacePicker } from '@/features/challenges/PlacePicker';
import { CATEGORY_LABEL, CATEGORY_ORDER } from '@/lib/categories';
import { allowedPlaces, toggled, tomorrowInMauritius, type PlaceRule } from '@/lib/challenges';
import { haptics } from '@/lib/haptics';
import { DISTRICTS } from '@/lib/regions';
import { challengeHref } from '@/lib/routes';
import { BackHeader, Button, CATEGORY_ICONS, Segmented, SelectChip, Text, toast, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';

const DURATIONS = [
  { hours: 3, label: '3 hours' },
  { hours: 6, label: '6 hours' },
  { hours: 24, label: '1 day' },
  { hours: 48, label: '2 days' },
  { hours: 72, label: '3 days' },
  { hours: 168, label: '1 week' },
  { hours: 336, label: '2 weeks' },
  { hours: 720, label: '30 days' },
  { hours: 2160, label: '90 days' },
];

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text variant="label" color="textMuted">
        {title}
      </Text>
      {children}
      {hint ? (
        <Text variant="caption" color="textMuted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export default function NewChallengeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data } = useSpots();
  const spots = useMemo(() => (data ?? []).filter((s) => (s.status ?? 'approved') === 'approved'), [data]);
  const { discoveredIds } = useMyDiscoveries();
  const { create } = useChallengeActions();

  const [name, setName] = useState('');
  const [goal, setGoal] = useState<ChallengeGoal>('most');
  const [target, setTarget] = useState(5);
  const [hours, setHours] = useState(72);
  const [start, setStart] = useState<'now' | 'tomorrow'>('now');
  const [mode, setMode] = useState<PlaceRule['mode']>('all');
  const [freeOnly, setFreeOnly] = useState(false);
  const [categories, setCategories] = useState(() => new Set<string>());
  const [districts, setDistricts] = useState(() => new Set<string>());
  const [picked, setPicked] = useState(() => new Set<string>());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [friends, setFriends] = useState(() => new Set<string>());
  const [saving, setSaving] = useState(false);

  const spotIds = allowedPlaces(spots, { mode, freeOnly, categories, districts, picked });
  const count = spotIds ? spotIds.length : spots.length;
  const goalTarget = Math.max(1, Math.min(target, count));
  const ready = name.trim().length >= 3 && count > 0;

  const save = async () => {
    setSaving(true);
    try {
      const id = await create({
        name: name.trim(),
        goal,
        target: goal === 'race' ? goalTarget : undefined,
        startsAt: start === 'tomorrow' ? tomorrowInMauritius() : undefined,
        hours,
        spotIds,
        inviteIds: [...friends],
      });
      haptics.success();
      toast('Challenge created', 'trophy');
      router.replace(challengeHref(id));
    } catch (e) {
      Alert.alert('Could not create the challenge', e instanceof Error ? e.message : 'Please try again.');
      setSaving(false);
    }
  };

  const step = (by: number) => {
    haptics.select();
    setTarget(Math.max(1, Math.min(count, goalTarget + by)));
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <BackHeader title="New challenge" modal />
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 24, paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled">
        <TextField label="Name" value={name} onChangeText={setName} maxLength={60} placeholder="Beach weekend" />

        <Section title="How to win">
          <Segmented
            options={[
              { key: 'most', label: 'Most places' },
              { key: 'race', label: 'First to reach' },
            ]}
            value={goal}
            onChange={setGoal}
          />
          {goal === 'race' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
              <Pressable onPress={() => step(-1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fewer places">
                <Ionicons name="remove-circle-outline" size={34} color={theme.colors.primary} />
              </Pressable>
              <Text variant="heading" style={{ minWidth: 90, textAlign: 'center' }}>
                {goalTarget} {goalTarget === 1 ? 'place' : 'places'}
              </Text>
              <Pressable onPress={() => step(1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="More places">
                <Ionicons name="add-circle-outline" size={34} color={theme.colors.primary} />
              </Pressable>
            </View>
          ) : (
            <Text variant="caption" color="textMuted">
              Whoever visits the most places before time runs out wins.
            </Text>
          )}
        </Section>

        <Section title="Duration">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {DURATIONS.map((d) => (
              <SelectChip key={d.hours} label={d.label} selected={d.hours === hours} onPress={() => setHours(d.hours)} />
            ))}
          </View>
          <Segmented
            options={[
              { key: 'now', label: 'Start now' },
              { key: 'tomorrow', label: 'Start at midnight' },
            ]}
            value={start}
            onChange={setStart}
          />
        </Section>

        <Section
          title="Places that count"
          hint={`${count} ${count === 1 ? 'place counts' : 'places count'}. Places you already discovered count too, if you visit them again.`}>
          <Segmented
            options={[
              { key: 'all', label: 'All' },
              { key: 'filter', label: 'By type' },
              { key: 'pick', label: 'Choose' },
            ]}
            value={mode}
            onChange={setMode}
          />
          {mode === 'filter' ? (
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <SelectChip label="Free entry only" icon="happy-outline" selected={freeOnly} onPress={() => setFreeOnly((v) => !v)} />
                {CATEGORY_ORDER.map((c) => (
                  <SelectChip
                    key={c}
                    label={CATEGORY_LABEL[c]}
                    icon={CATEGORY_ICONS[c]}
                    selected={categories.has(c)}
                    onPress={() => setCategories((s) => toggled(s, c))}
                  />
                ))}
              </View>
              <Text variant="caption" color="textMuted">
                Districts
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {DISTRICTS.map((d) => (
                  <SelectChip
                    key={d.name}
                    label={d.name}
                    selected={districts.has(d.name)}
                    onPress={() => setDistricts((s) => toggled(s, d.name))}
                  />
                ))}
              </View>
            </View>
          ) : mode === 'pick' ? (
            <Button
              title={picked.size ? `${picked.size} chosen · change` : 'Choose places'}
              variant="secondary"
              onPress={() => setPickerOpen(true)}
              icon={<Ionicons name="list" size={18} color={theme.colors.text} />}
            />
          ) : null}
        </Section>

        <Section title="Invite friends" hint="Up to 20 people, including you. You also get a code to share.">
          <FriendPicker selected={friends} onToggle={(id) => setFriends((s) => toggled(s, id))} />
        </Section>

        <Button title="Create challenge" onPress={save} loading={saving} disabled={!ready} />
      </ScrollView>
      <PlacePicker
        visible={pickerOpen}
        spots={spots}
        discoveredIds={discoveredIds}
        selected={picked}
        onToggle={(id) => setPicked((s) => toggled(s, id))}
        onClose={() => setPickerOpen(false)}
      />
    </KeyboardAvoidingView>
  );
}
