import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuthActions } from '@/data/hooks';
import { AuthError } from '@/data/repositories';
import { TextField } from '@/features/auth/TextField';
import { BackHeader, Button, Text, toast, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';

export default function DeleteAccountScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { deleteAccount } = useAuthActions();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password);
      toast('Your account is deleted', 'checkmark-circle');
    } catch (e) {
      setError(
        e instanceof AuthError && e.code === 'invalid-credentials'
          ? 'Wrong password.'
          : e instanceof Error
            ? e.message
            : 'Something went wrong. Please try again.',
      );
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <BackHeader title="Delete account" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 24, gap: 20, paddingBottom: insets.bottom + 40 }}>
        <View style={{ gap: 10 }}>
          <Text variant="heading">This cannot be undone</Text>
          <Text color="textMuted">
            Your profile, discoveries, posts, photos, likes, follows and challenges are deleted for good. Challenges you created
            are deleted for everyone in them.
          </Text>
          <Text color="textMuted">
            Places and restaurants you added that are already on the map stay there, without your name or photos.
          </Text>
        </View>
        <TextField
          label="Your password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          error={error}
        />
        <Button
          title="Delete my account"
          loading={busy}
          disabled={!password}
          onPress={() =>
            Alert.alert('Delete your account?', 'Everything you did in Laventir is deleted for good.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete', style: 'destructive', onPress: remove },
            ])
          }
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
