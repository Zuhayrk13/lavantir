import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSubmissions } from '@/data/hooks';
import { isDemoMode } from '@/data/supabase/config';
import type { Difficulty, LngLat, Spot, SpotCategory } from '@/data/types';
import { TextField } from '@/features/auth/TextField';
import { useUserLocation } from '@/features/map/useUserLocation';
import { LocationPicker } from '@/features/submit/LocationPicker';
import { CATEGORY_ORDER, CATEGORY_SINGULAR } from '@/lib/categories';
import { haptics } from '@/lib/haptics';
import { persistPhoto, pickPhoto } from '@/lib/photos';
import { regionFor } from '@/lib/regions';
import { validateSpotForm } from '@/lib/submission';
import { Button, CATEGORY_ICONS, Segmented, Text, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';
import { goBack } from '@/lib/goBack';

const MAX_PHOTOS = 3;
const ISLAND_CENTER: LngLat = [57.55, -20.25];

export default function SubmitSpotScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ lng?: string; lat?: string }>();
  const location = useUserLocation();
  const { submitSpot } = useSubmissions();

  const start: LngLat | null = params.lng && params.lat ? [Number(params.lng), Number(params.lat)] : null;
  const [coordinate, setCoordinate] = useState<LngLat | null>(start);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SpotCategory>('waterfall');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [errors, setErrors] = useState<ReturnType<typeof validateSpotForm>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<Spot | null>(null);

  const addPhoto = async (source: 'library' | 'camera') => {
    const result = await pickPhoto(source);
    if (!result) return;
    if ('error' in result) {
      Alert.alert('Camera access needed', 'Allow camera access in Settings to take photos.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    haptics.light();
    setPhotos((p) => [...p, result.uri].slice(0, MAX_PHOTOS));
  };

  const send = async () => {
    const problems = validateSpotForm({ name, category, difficulty, description, coordinate, photoUris: photos });
    setErrors(problems);
    if (Object.keys(problems).length || !coordinate) {
      haptics.warning();
      return;
    }
    setSending(true);
    try {
      // Demo mode keeps photos on the phone, so copy them out of the picker's temporary folder.
      const photoUris = isDemoMode() ? await Promise.all(photos.map(persistPhoto)) : photos;
      const spot = await submitSpot({
        name,
        category,
        difficulty,
        description,
        coordinate,
        region: regionFor(coordinate),
        photoUris,
      });
      haptics.success();
      setSent(spot);
    } catch (e) {
      Alert.alert('Could not send the spot', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <View style={[styles.done, { paddingTop: insets.top + 80, paddingBottom: insets.bottom + 24, backgroundColor: theme.colors.bg }]}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={[styles.doneIcon, { backgroundColor: `${theme.colors.primary}1F` }]}>
          <Ionicons name="hourglass-outline" size={40} color={theme.colors.primary} />
        </Animated.View>
        <Text variant="title" style={{ textAlign: 'center' }}>
          Thanks for adding {sent.name}!
        </Text>
        <Text color="textMuted" style={{ textAlign: 'center' }}>
          An admin will check it soon. Until then it shows on your map as waiting for approval. Adding a spot
          doesn’t count as discovering it: go there to unlock it like everyone else.
        </Text>
        <View style={{ flex: 1 }} />
        <Button
          title="Suggest a small restaurant nearby"
          variant="secondary"
          onPress={() => router.replace({ pathname: '/suggest-restaurant', params: { spot: sent.id } })}
          icon={<Ionicons name="restaurant-outline" size={18} color={theme.colors.text} />}
        />
        <Button title="Done" onPress={goBack} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 8, borderColor: theme.colors.border }]}>
        <Pressable onPress={goBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
          <Ionicons name="close" size={26} color={theme.colors.text} />
        </Pressable>
        <Text variant="heading">Add a spot</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <Animated.View entering={FadeInDown.duration(400)}>
          <Text color="textMuted">
            Know a place more people should see? Every new spot is checked by an admin before it appears on the map.
          </Text>
        </Animated.View>

        <View style={{ gap: 8 }}>
          <Text variant="label" color="textMuted">
            Where is it?
          </Text>
          <LocationPicker
            value={coordinate}
            onChange={setCoordinate}
            initialCenter={start ?? location.coordinate ?? ISLAND_CENTER}
            myLocation={location.coordinate}
          />
          {errors.coordinate ? (
            <Text variant="caption" color="accent">
              {errors.coordinate}
            </Text>
          ) : coordinate ? (
            <Text variant="caption" color="textMuted">
              Near {regionFor(coordinate)} · move the map to put the pin exactly on the spot
            </Text>
          ) : null}
        </View>

        <TextField label="Name" value={name} onChangeText={setName} placeholder="e.g. Bassin Blanc lookout" error={errors.name} maxLength={80} />

        <View style={{ gap: 8 }}>
          <Text variant="label" color="textMuted">
            Type
          </Text>
          <View style={styles.chips}>
            {CATEGORY_ORDER.map((c) => {
              const active = c === category;
              return (
                <Pressable
                  key={c}
                  onPress={() => {
                    haptics.select();
                    setCategory(c);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                      borderColor: active ? theme.colors.primary : theme.colors.border,
                    },
                  ]}>
                  <Ionicons name={CATEGORY_ICONS[c]} size={15} color={active ? theme.colors.onPrimary : theme.colors.text} />
                  <Text variant="caption" style={{ color: active ? theme.colors.onPrimary : theme.colors.text }}>
                    {CATEGORY_SINGULAR[c]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text variant="label" color="textMuted">
            How hard is it to get there?
          </Text>
          <Segmented
            options={[
              { key: 'easy', label: 'Easy' },
              { key: 'moderate', label: 'Moderate' },
              { key: 'hard', label: 'Hard' },
            ]}
            value={difficulty}
            onChange={setDifficulty}
          />
        </View>

        <TextField
          label="About this place"
          value={description}
          onChangeText={setDescription}
          placeholder="How to get there, best time to go, what to watch out for…"
          multiline
          maxLength={1000}
          style={{ minHeight: 100, textAlignVertical: 'top' }}
          error={errors.description}
        />

        <View style={{ gap: 8 }}>
          <Text variant="label" color="textMuted">
            Photos ({photos.length}/{MAX_PHOTOS})
          </Text>
          <View style={styles.photos}>
            {photos.map((uri, i) => (
              <View key={uri}>
                <Image source={{ uri }} style={[styles.photo, { borderRadius: theme.radii.md }]} contentFit="cover" />
                <Pressable
                  onPress={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                  style={styles.removePhoto}
                  accessibilityRole="button"
                  accessibilityLabel="Remove photo">
                  <Ionicons name="close" size={14} color="#fff" />
                </Pressable>
              </View>
            ))}
            {photos.length < MAX_PHOTOS ? (
              <>
                <Pressable
                  onPress={() => addPhoto('library')}
                  accessibilityRole="button"
                  accessibilityLabel="Add a photo from your gallery"
                  style={[styles.photo, styles.addPhoto, { borderColor: theme.colors.border, borderRadius: theme.radii.md }]}>
                  <Ionicons name="images-outline" size={24} color={theme.colors.primary} />
                  <Text variant="caption" color="textMuted">
                    Gallery
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => addPhoto('camera')}
                  accessibilityRole="button"
                  accessibilityLabel="Take a photo"
                  style={[styles.photo, styles.addPhoto, { borderColor: theme.colors.border, borderRadius: theme.radii.md }]}>
                  <Ionicons name="camera-outline" size={24} color={theme.colors.primary} />
                  <Text variant="caption" color="textMuted">
                    Camera
                  </Text>
                </Pressable>
              </>
            ) : null}
          </View>
          {errors.photos ? (
            <Text variant="caption" color="accent">
              {errors.photos}
            </Text>
          ) : null}
        </View>

        <Button
          title={sending ? 'Sending…' : 'Send for approval'}
          loading={sending}
          onPress={send}
          icon={<Ionicons name="paper-plane" size={18} color={theme.colors.onPrimary} />}
        />
      </ScrollView>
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 36, borderRadius: 18, borderWidth: 1 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: { width: 96, height: 120 },
  addPhoto: { borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 4 },
  removePhoto: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  done: { flex: 1, paddingHorizontal: 24, gap: 14, alignItems: 'stretch' },
  doneIcon: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});
