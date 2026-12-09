import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuthActions, useSession } from '@/data/hooks';
import { TextField } from '@/features/auth/TextField';
import { haptics } from '@/lib/haptics';
import { Avatar, Button, Text, toast, useTheme } from '@/ui';

const MAX_BIO = 120;

export default function EditProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const user = useSession((s) => s.user);
  const { updateProfile } = useAuthActions();
  const [name, setName] = useState(user?.displayName ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [saving, setSaving] = useState(false);

  if (!user) return null;
  const nameError = name.trim().length < 2 ? 'Use at least 2 characters' : null;

  const save = async () => {
    if (nameError) return;
    setSaving(true);
    try {
      await updateProfile({ displayName: name, bio });
      haptics.success();
      toast('Profile updated', 'checkmark-circle');
      router.back();
    } catch {
      Alert.alert('Could not save', 'Please try again.');
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 8, borderColor: theme.colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
          <Ionicons name="close" size={26} color={theme.colors.text} />
        </Pressable>
        <Text variant="heading">Edit profile</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Avatar user={{ displayName: name || user.displayName, avatarColor: user.avatarColor }} size={88} />
          <Text variant="caption" color="textMuted">
            {user.email}
          </Text>
        </View>
        <TextField label="Name" value={name} onChangeText={setName} error={name ? nameError : null} autoCapitalize="words" maxLength={40} />
        <View style={{ gap: 4 }}>
          <TextField
            label="Bio"
            value={bio}
            onChangeText={(t) => setBio(t.slice(0, MAX_BIO))}
            placeholder="Waterfall hunter, sunrise chaser…"
            multiline
            style={{ minHeight: 90, textAlignVertical: 'top' }}
          />
          <Text variant="caption" color="textMuted" style={{ alignSelf: 'flex-end' }}>
            {bio.length}/{MAX_BIO}
          </Text>
        </View>
        <Button title="Save" onPress={save} loading={saving} disabled={!!nameError} />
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
