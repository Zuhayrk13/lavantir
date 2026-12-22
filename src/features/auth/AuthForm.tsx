import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuthActions } from '@/data/hooks';
import { AuthError } from '@/data/repositories';
import { validateDisplayName, validateEmail, validatePassword } from '@/lib/validation';
import { Button, Text, useTheme } from '@/ui';
import { goBack } from '@/lib/goBack';
import { COLUMN } from '@/ui/layout';

import { TextField } from './TextField';

type Mode = 'sign-in' | 'sign-up';

export function AuthForm({ mode }: { mode: Mode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { signIn, signUp, resetPassword } = useAuthActions();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Set once sign-up worked but the account waits for its emailed link. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const forgot = async () => {
    const problem = validateEmail(email);
    setErrors({ email: problem ? 'Enter your email above first.' : null });
    setFormError(null);
    if (problem) return;
    try {
      await resetPassword(email);
      setNotice(`If ${email.trim()} has an account, we sent it a link to choose a new password.`);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    }
  };

  const submit = async () => {
    const next = {
      name: mode === 'sign-up' ? validateDisplayName(name) : null,
      email: validateEmail(email),
      password: mode === 'sign-up' ? validatePassword(password) : password ? null : 'Enter your password.',
    };
    setErrors(next);
    setFormError(null);
    if (Object.values(next).some(Boolean)) return;
    setBusy(true);
    try {
      if (mode === 'sign-up') await signUp({ displayName: name, email, password });
      else await signIn({ email, password });
    } catch (e) {
      if (e instanceof AuthError && e.code === 'confirm-email') setSentTo(email.trim());
      else setFormError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <View style={[{ flex: 1, backgroundColor: theme.colors.bg, padding: 24, paddingTop: insets.top + 80, gap: 20 }, COLUMN]}>
        <Animated.View entering={FadeInDown.duration(500)} style={{ gap: 14, alignItems: 'center' }}>
          <View
            style={{
              width: 88,
              height: 88,
              borderRadius: 44,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: `${theme.colors.primary}1F`,
            }}>
            <Ionicons name="mail-unread-outline" size={40} color={theme.colors.primary} />
          </View>
          <Text variant="title" style={{ textAlign: 'center' }}>
            Check your email
          </Text>
          <Text color="textMuted" style={{ textAlign: 'center' }}>
            We sent a link to {sentTo}. Open it on this {Platform.OS === 'web' ? 'device, in this browser,' : 'phone'} to confirm your account and start exploring.
          </Text>
        </Animated.View>
        <View style={{ flex: 1 }} />
        <Button title="I confirmed it, log in" onPress={() => router.replace('/sign-in')} />
        <Button title="Use a different email" variant="ghost" onPress={() => setSentTo(null)} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={[{ flex: 1, backgroundColor: theme.colors.bg }, COLUMN]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 24, paddingTop: insets.top + 12, gap: 24, flexGrow: 1 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={goBack} hitSlop={12}>
          <Ionicons name="chevron-back" size={28} color={theme.colors.text} />
        </Pressable>
        <Animated.View entering={FadeInDown.duration(500)} style={{ gap: 8 }}>
          <Text variant="title">{mode === 'sign-up' ? 'Start your adventure' : 'Welcome back'}</Text>
          <Text color="textMuted">
            {mode === 'sign-up'
              ? 'Your island starts grey. Every spot you visit brings it to life.'
              : 'Pick up where you left off.'}
          </Text>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(120).duration(500)} style={{ gap: 16 }}>
          {mode === 'sign-up' ? (
            <TextField label="Name" value={name} onChangeText={setName} autoComplete="name" error={errors.name} />
          ) : null}
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            error={errors.email}
          />
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
            error={errors.password}
          />
          {mode === 'sign-in' ? (
            <Pressable onPress={forgot} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'flex-end' }}>
              <Text variant="caption" color="primary">
                Forgot password?
              </Text>
            </Pressable>
          ) : null}
          {notice ? (
            <Text variant="caption" color="textMuted">
              {notice}
            </Text>
          ) : null}
          {formError ? (
            <Text variant="caption" color="accent">
              {formError}
            </Text>
          ) : null}
        </Animated.View>
        <View style={{ flex: 1 }} />
        <Button title={mode === 'sign-up' ? 'Create account' : 'Log in'} onPress={submit} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
