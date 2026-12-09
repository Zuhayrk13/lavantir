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

import { TextField } from './TextField';

type Mode = 'sign-in' | 'sign-up';

export function AuthForm({ mode }: { mode: Mode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { signIn, signUp } = useAuthActions();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
      setFormError(e instanceof AuthError ? e.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 24, paddingTop: insets.top + 12, gap: 24, flexGrow: 1 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} hitSlop={12}>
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
