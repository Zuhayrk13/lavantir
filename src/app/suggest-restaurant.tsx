import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSpot, useSubmissions } from '@/data/hooks';
import type { LngLat } from '@/data/types';
import { TextField } from '@/features/auth/TextField';
import { useUserLocation } from '@/features/map/useUserLocation';
import { LocationPicker } from '@/features/submit/LocationPicker';
import { haptics } from '@/lib/haptics';
import { validateRestaurantForm } from '@/lib/submission';
import { Button, Segmented, Text, toast, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';
import { goBack } from '@/lib/goBack';

/** Suggest a small local place to eat near a spot. Admins approve it before others see it. */
export default function SuggestRestaurantScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { spot: spotId = '' } = useLocalSearchParams<{ spot?: string }>();
  const { data: spot } = useSpot(spotId);
  const location = useUserLocation();
  const { suggestRestaurant } = useSubmissions();

  const [coordinate, setCoordinate] = useState<LngLat | null>(null);
  const [name, setName] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [price, setPrice] = useState<'1' | '2' | '3'>('1');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<ReturnType<typeof validateRestaurantForm>>({});
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!spot) return;
    const problems = validateRestaurantForm({ name, cuisine, note, coordinate }, spot.coordinate);
    setErrors(problems);
    if (Object.keys(problems).length || !coordinate) {
      haptics.warning();
      return;
    }
    setSending(true);
    try {
      await suggestRestaurant({ spotId: spot.id, name, cuisine, priceLevel: Number(price) as 1 | 2 | 3, note, coordinate });
      haptics.success();
      toast('Thanks! An admin will check it soon', 'restaurant');
      goBack();
    } catch (e) {
      Alert.alert('Could not send it', e instanceof Error ? e.message : 'Please try again.');
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 8, borderColor: theme.colors.border }]}>
        <Pressable onPress={goBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
          <Ionicons name="close" size={26} color={theme.colors.text} />
        </Pressable>
        <Text variant="heading">Suggest a place to eat</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <Text color="textMuted">
          A small local place near {spot?.name ?? 'this spot'} that’s worth it: a roadside dholl puri stand, a family table,
          a beach shack. Skip the big chains.
        </Text>

        {spot ? (
          <View style={{ gap: 8 }}>
            <Text variant="label" color="textMuted">
              Where is it? (within 5 km of the spot)
            </Text>
            <LocationPicker value={coordinate} onChange={setCoordinate} initialCenter={spot.coordinate} myLocation={location.coordinate} height={200} />
            {errors.coordinate ? (
              <Text variant="caption" color="accent">
                {errors.coordinate}
              </Text>
            ) : null}
          </View>
        ) : null}

        <TextField label="Name" value={name} onChangeText={setName} error={errors.name} maxLength={60} />
        <TextField label="What do they serve?" value={cuisine} onChangeText={setCuisine} placeholder="Creole, seafood, street food…" maxLength={40} />

        <View style={{ gap: 8 }}>
          <Text variant="label" color="textMuted">
            Price
          </Text>
          <Segmented
            options={[
              { key: '1', label: 'Rs · cheap' },
              { key: '2', label: 'Rs Rs' },
              { key: '3', label: 'Rs Rs Rs' },
            ]}
            value={price}
            onChange={setPrice}
          />
        </View>

        <TextField
          label="Why go there?"
          value={note}
          onChangeText={setNote}
          placeholder="What to order, opening times…"
          multiline
          maxLength={280}
          style={{ minHeight: 80, textAlignVertical: 'top' }}
          error={errors.note}
        />

        <Button title={sending ? 'Sending…' : 'Send for approval'} loading={sending} disabled={!spot} onPress={send} />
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
});
