import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DataProvider } from '@/data/DataProvider';
import { usePrefs } from '@/data/prefs';
import { useSession } from '@/data/session';
import { RejectedUnlocks } from '@/features/sync/SyncStatus';
import { ThemeProvider, ToastHost, useTheme } from '@/ui';
import { AlertHost } from '@/ui/alert';
import { COLUMN } from '@/ui/layout';
import { usePageColor } from '@/ui/pageColor';

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const theme = useTheme();
  usePageColor(theme.colors.bg);
  const status = useSession((s) => s.status);
  const prefsLoaded = usePrefs((s) => s.loaded);
  const [fontsLoaded] = useFonts({
    Fraunces_600SemiBold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });
  const ready = fontsLoaded && prefsLoaded && status !== 'loading';

  useEffect(() => {
    usePrefs.getState().load();
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.bg, ...COLUMN },
          animation: 'slide_from_right',
        }}>
        <Stack.Protected guard={status === 'signed-in'}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade', contentStyle: { backgroundColor: theme.colors.bg } }} />
          <Stack.Screen name="spot/[id]" />
          <Stack.Screen name="user/[id]" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="new-post" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="edit-profile" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="submit-spot" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="suggest-restaurant" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="places" />
          <Stack.Screen name="challenges" />
          <Stack.Screen name="challenge/[id]" />
          <Stack.Screen name="new-challenge" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="passport" />
          <Stack.Screen name="plan" />
          <Stack.Screen name="share" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="admin" />
          <Stack.Screen name="edit-spot" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="my-spots" />
          <Stack.Screen name="blocked" />
          <Stack.Screen name="delete-account" />
        </Stack.Protected>
        <Stack.Screen name="auth-callback" options={{ animation: 'fade' }} />
        <Stack.Protected guard={status !== 'signed-in'}>
          <Stack.Screen name="(auth)" options={{ animation: 'fade', contentStyle: { backgroundColor: theme.colors.bg } }} />
        </Stack.Protected>
      </Stack>
      {status === 'signed-in' ? <RejectedUnlocks /> : null}
      <ToastHost />
      <AlertHost />
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <DataProvider>
          <BottomSheetModalProvider>
            <RootStack />
          </BottomSheetModalProvider>
        </DataProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
