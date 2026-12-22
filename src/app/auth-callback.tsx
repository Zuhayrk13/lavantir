import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuthActions, useSession } from '@/data/hooks';
import type { User } from '@/data/types';
import { TextField } from '@/features/auth/TextField';
import { validatePassword } from '@/lib/validation';
import { Button, Text, useTheme } from '@/ui';

/** Opened by the links in Supabase's emails: confirms an account, or lets you choose a new password. */
export default function AuthCallback() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const url = Linking.useLinkingURL();
  const { completeFromLink, setNewPassword } = useAuthActions();
  const handled = useRef(false);
  const [state, setState] = useState<'working' | 'new-password' | 'error'>('working');
  const [message, setMessage] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const status = useSession((s) => s.status);

  // The map only opens once the app knows you are logged in.
  useEffect(() => {
    if (done && status === 'signed-in') router.replace('/(tabs)');
  }, [done, status]);

  useEffect(() => {
    if (!url || handled.current) return;
    handled.current = true;
    completeFromLink(url).then(
      ({ user: u, recovery }) => {
        if (recovery) {
          setUser(u);
          setState('new-password');
        } else setDone(true);
      },
      (e: Error) => {
        setMessage(e.message);
        setState('error');
      },
    );
  }, [url, completeFromLink]);

  const save = async () => {
    const problem = validatePassword(password);
    setError(problem);
    if (problem || !user) return;
    setBusy(true);
    try {
      await setNewPassword(password, user);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, padding: 24, paddingTop: insets.top + 60, gap: 20, backgroundColor: theme.colors.bg }}>
      {state === 'working' ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <ActivityIndicator color={theme.colors.primary} />
          <Text color="textMuted">Logging you in…</Text>
        </View>
      ) : state === 'error' ? (
        <>
          <Ionicons name="alert-circle-outline" size={40} color={theme.colors.accent} />
          <Text variant="title">That link didn’t work</Text>
          <Text color="textMuted">{message}</Text>
          <View style={{ flex: 1 }} />
          <Button title="Go to log in" onPress={() => router.replace('/sign-in')} />
        </>
      ) : (
        <>
          <Text variant="title">Choose a new password</Text>
          <TextField
            label="New password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            error={error}
          />
          <View style={{ flex: 1 }} />
          <Button title="Save and continue" onPress={save} loading={busy} />
        </>
      )}
    </View>
  );
}
