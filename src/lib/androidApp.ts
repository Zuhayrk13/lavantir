import { Platform } from 'react-native';

/** Where to get the Android app: only offered on the website, in a browser on an Android phone. */
export function androidAppUrl(): string | null {
  const url = process.env.EXPO_PUBLIC_ANDROID_APP_URL;
  return url && Platform.OS === 'web' && /android/i.test(navigator.userAgent) ? url : null;
}
