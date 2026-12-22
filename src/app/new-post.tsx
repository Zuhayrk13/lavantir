import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCreatePost, useMyDiscoveries, useSpots } from '@/data/hooks';
import type { Spot } from '@/data/types';
import { CATEGORY_LABEL } from '@/lib/categories';
import { haptics } from '@/lib/haptics';
import { persistPhoto, pickPhoto } from '@/lib/photos';
import { isDemoMode } from '@/data/supabase/config';
import { Button, CATEGORY_ICONS, SpotImage, Text, toast, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';
import { goBack } from '@/lib/goBack';

const MAX_CAPTION = 300;
const MAX_PHOTOS = 4;

export default function NewPostScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ spot?: string }>();
  const { data: spots = [] } = useSpots();
  const { discoveredIds } = useMyDiscoveries();
  const createPost = useCreatePost();
  const [photos, setPhotos] = useState<string[]>([]);
  const [current, setCurrent] = useState(0);
  const photo = photos[current] ?? photos[0] ?? null;
  const [spotId, setSpotId] = useState<string | null>(params.spot ?? null);
  const [caption, setCaption] = useState('');
  const [query, setQuery] = useState('');
  const [posting, setPosting] = useState(false);

  const spot = spots.find((s) => s.id === spotId) ?? null;
  // Spots you discovered come first: that is most likely where the photo is from.
  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    return spots
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.region.toLowerCase().includes(q))
      .sort((a, b) => Number(discoveredIds.has(b.id)) - Number(discoveredIds.has(a.id)));
  }, [spots, query, discoveredIds]);

  const choose = async (source: 'library' | 'camera') => {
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
    setPhotos((p) => {
      const next = [...p, result.uri].slice(0, MAX_PHOTOS);
      setCurrent(next.length - 1);
      return next;
    });
  };
  const removeCurrent = () => {
    setPhotos((p) => p.filter((_, i) => i !== current));
    setCurrent(0);
  };

  const canPost = !!photo && !!spot && !posting;
  const missing = !photo ? 'Add a photo' : !spot ? 'Pick the spot' : null;

  const submit = async () => {
    if (!photo || !spot) return;
    setPosting(true);
    try {
      // Demo mode keeps photos on the phone; with the backend they are uploaded straight away.
      const imageUris = isDemoMode() ? await Promise.all(photos.map(persistPhoto)) : photos;
      await createPost({ spotId: spot.id, caption, imageUris });
      haptics.success();
      toast('Posted to the feed', 'checkmark-circle');
      goBack();
    } catch (e) {
      Alert.alert('Could not post', e instanceof Error ? e.message : 'Please try again.');
      setPosting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 8, borderColor: theme.colors.border }]}>
        <Pressable onPress={goBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
          <Ionicons name="close" size={26} color={theme.colors.text} />
        </Pressable>
        <Text variant="heading">New post</Text>
        <Pressable
          onPress={submit}
          disabled={!canPost}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Share post">
          <Text variant="heading" style={{ color: canPost ? theme.colors.primary : theme.colors.textMuted }}>
            {posting ? 'Posting…' : 'Share'}
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 20, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        {photo ? (
          <Animated.View entering={ZoomIn.springify().damping(16)}>
            <Image source={{ uri: photo }} style={[styles.photo, { borderRadius: theme.radii.lg }]} contentFit="cover" />
            <View style={styles.photoActions}>
              {photos.length < MAX_PHOTOS ? (
                <Pressable onPress={() => choose('library')} style={styles.photoButton} accessibilityLabel="Add another photo">
                  <Ionicons name="add" size={16} color="#fff" />
                  <Text variant="caption" style={{ color: '#fff' }}>
                    Add ({photos.length}/{MAX_PHOTOS})
                  </Text>
                </Pressable>
              ) : null}
              <Pressable onPress={removeCurrent} style={styles.photoButton} accessibilityLabel="Remove this photo">
                <Ionicons name="trash" size={16} color="#fff" />
              </Pressable>
            </View>
            {photos.length > 1 ? (
              <View style={styles.thumbs}>
                {photos.map((uri, i) => (
                  <Pressable key={uri} onPress={() => setCurrent(i)} accessibilityLabel={`Photo ${i + 1}`}>
                    <Image
                      source={{ uri }}
                      style={[styles.thumb, { borderColor: i === current ? theme.colors.primary : 'transparent' }]}
                      contentFit="cover"
                    />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </Animated.View>
        ) : (
          <View style={[styles.empty, { borderColor: theme.colors.border, borderRadius: theme.radii.lg, backgroundColor: theme.colors.surface }]}>
            <View style={[styles.emptyIcon, { backgroundColor: `${theme.colors.primary}18` }]}>
              <Ionicons name="camera" size={30} color={theme.colors.primary} />
            </View>
            <Text variant="heading">Share a moment</Text>
            <Text color="textMuted" style={{ textAlign: 'center', paddingHorizontal: 24 }}>
              A photo from a place you visited in Mauritius.
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <Button
                title="Gallery"
                onPress={() => choose('library')}
                icon={<Ionicons name="images-outline" size={18} color={theme.colors.onPrimary} />}
              />
              <Button
                title="Camera"
                variant="secondary"
                onPress={() => choose('camera')}
                icon={<Ionicons name="camera-outline" size={18} color={theme.colors.text} />}
              />
            </View>
          </View>
        )}

        <View style={{ gap: 8 }}>
          <Text variant="label" color="textMuted">
            Caption
          </Text>
          <TextInput
            value={caption}
            onChangeText={(t) => setCaption(t.slice(0, MAX_CAPTION))}
            placeholder="What made this place special?"
            placeholderTextColor={theme.colors.textMuted}
            multiline
            style={[
              theme.type.body,
              styles.caption,
              { color: theme.colors.text, backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.radii.md },
            ]}
          />
          <Text variant="caption" color="textMuted" style={{ alignSelf: 'flex-end' }}>
            {caption.length}/{MAX_CAPTION}
          </Text>
        </View>

        <View style={{ gap: 10 }}>
          <Text variant="label" color="textMuted">
            Where was this?
          </Text>
          {spot ? (
            <Animated.View entering={FadeIn} style={[styles.selected, { backgroundColor: theme.colors.surface, borderColor: theme.colors.primary }]}>
              <SpotImage spot={spot} height={52} width={52} radius={12} style={{ width: 52 }} zoom={15.6} />
              <View style={{ flex: 1 }}>
                <Text variant="heading" style={{ fontSize: 15 }}>
                  {spot.name}
                </Text>
                <Text variant="caption" color="textMuted">
                  {spot.region}
                </Text>
              </View>
              <Pressable onPress={() => setSpotId(null)} hitSlop={10} accessibilityLabel="Change spot">
                <Text variant="caption" color="primary">
                  Change
                </Text>
              </Pressable>
            </Animated.View>
          ) : (
            <>
              <View style={[styles.search, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <Ionicons name="search" size={16} color={theme.colors.textMuted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search spots"
                  placeholderTextColor={theme.colors.textMuted}
                  style={[theme.type.body, { flex: 1, color: theme.colors.text, paddingVertical: 0 }]}
                />
              </View>
              {options.slice(0, 8).map((s: Spot) => (
                <Pressable
                  key={s.id}
                  onPress={() => {
                    haptics.select();
                    setSpotId(s.id);
                    setQuery('');
                  }}
                  style={({ pressed }) => [styles.option, { opacity: pressed ? 0.6 : 1 }]}>
                  <Ionicons name={CATEGORY_ICONS[s.category]} size={18} color={theme.colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15 }}>{s.name}</Text>
                    <Text variant="caption" color="textMuted">
                      {s.region} · {CATEGORY_LABEL[s.category]}
                    </Text>
                  </View>
                  {discoveredIds.has(s.id) ? <Ionicons name="checkmark-circle" size={16} color={theme.colors.primary} /> : null}
                </Pressable>
              ))}
            </>
          )}
        </View>

        <Button
          title={missing ?? (posting ? 'Posting…' : 'Share to feed')}
          disabled={!canPost}
          loading={posting}
          onPress={submit}
          icon={canPost ? <Ionicons name="paper-plane" size={18} color={theme.colors.onPrimary} /> : undefined}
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
  photo: { width: '100%', aspectRatio: 4 / 5 },
  photoActions: { position: 'absolute', right: 12, top: 12, flexDirection: 'row', gap: 8 },
  thumbs: { flexDirection: 'row', gap: 8, marginTop: 10 },
  thumb: { width: 56, height: 70, borderRadius: 10, borderWidth: 2 },
  photoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 36, borderWidth: 1.5, borderStyle: 'dashed' },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  caption: { minHeight: 96, padding: 14, borderWidth: 1, textAlignVertical: 'top' },
  selected: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 18, borderWidth: 1.5 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 44, borderRadius: 999, borderWidth: 1 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 4 },
});
