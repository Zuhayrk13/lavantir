import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAdminActions, useSession, useSpot } from '@/data/hooks';
import type { Difficulty, LngLat, SpotCategory } from '@/data/types';
import { TextField } from '@/features/auth/TextField';
import { useUserLocation } from '@/features/map/useUserLocation';
import { LocationPicker } from '@/features/submit/LocationPicker';
import { CATEGORY_ORDER, CATEGORY_SINGULAR } from '@/lib/categories';
import { haptics } from '@/lib/haptics';
import { regionFor } from '@/lib/regions';
import { Button, Segmented, Text, toast, useTheme } from '@/ui';

/** Admins fix a spot: name, type, description, and the exact pin. */
export default function EditSpotScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  const me = useSession((s) => s.user);
  const { data: spot } = useSpot(id);
  const location = useUserLocation();
  const { updateSpot } = useAdminActions();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<SpotCategory>('nature');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [coordinate, setCoordinate] = useState<LngLat | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!spot) return;
    setName(spot.name);
    setDescription(spot.description);
    setCategory(spot.category);
    setDifficulty(spot.difficulty);
    setCoordinate(spot.coordinate);
  }, [spot]);

  if (!me?.isAdmin) return null;

  const save = async () => {
    if (!spot || !coordinate || name.trim().length < 2) return;
    setSaving(true);
    try {
      await updateSpot(spot.id, {
        name: name.trim(),
        description: description.trim(),
        category,
        difficulty,
        coordinate,
        region: regionFor(coordinate),
      });
      haptics.success();
      toast('Spot updated', 'checkmark-circle');
      router.back();
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Please try again.');
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 8, borderColor: theme.colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
          <Ionicons name="close" size={26} color={theme.colors.text} />
        </Pressable>
        <Text variant="heading">Edit spot</Text>
        <View style={{ width: 26 }} />
      </View>
      {spot ? (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
          <LocationPicker value={coordinate} onChange={setCoordinate} initialCenter={spot.coordinate} myLocation={location.coordinate} />
          <TextField label="Name" value={name} onChangeText={setName} maxLength={80} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {CATEGORY_ORDER.map((c) => (
              <Pressable
                key={c}
                onPress={() => setCategory(c)}
                style={[styles.chip, { backgroundColor: c === category ? theme.colors.primary : theme.colors.surface, borderColor: theme.colors.border }]}>
                <Text variant="caption" style={{ color: c === category ? theme.colors.onPrimary : theme.colors.text }}>
                  {CATEGORY_SINGULAR[c]}
                </Text>
              </Pressable>
            ))}
          </View>
          <Segmented
            options={[
              { key: 'easy', label: 'Easy' },
              { key: 'moderate', label: 'Moderate' },
              { key: 'hard', label: 'Hard' },
            ]}
            value={difficulty}
            onChange={setDifficulty}
          />
          <TextField
            label="Description"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={1000}
            style={{ minHeight: 120, textAlignVertical: 'top' }}
          />
          <Button title="Save" onPress={save} loading={saving} />
        </ScrollView>
      ) : null}
    </KeyboardAvoidingView>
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
  chip: { paddingHorizontal: 12, height: 34, borderRadius: 17, borderWidth: 1, justifyContent: 'center' },
});
