import type { ExpoConfig } from 'expo/config';

// The development app has its own id, so it can be installed next to the real one.
const IS_DEV = process.env.APP_VARIANT === 'development';
const APP_ID = IS_DEV ? 'com.laventir.app.dev' : 'com.laventir.app';
const PROJECT_ID = '01b72a03-e1d4-4143-b637-5b0cd45d50f9';

const config: ExpoConfig = {
  name: IS_DEV ? 'Laventir Dev' : 'Laventir',
  slug: 'laventir',
  // Updates only reach builds with the same version. Raise it whenever native code changes
  // (a new native package, permission, icon or plugin), then make new builds.
  version: '1.3.0',
  runtimeVersion: { policy: 'appVersion' },
  updates: { url: `https://u.expo.dev/${PROJECT_ID}` },
  orientation: 'portrait',
  // Drawn from the real shape of the island, like the app itself.
  icon: './assets/images/icon.png',
  scheme: 'laventir',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: APP_ID,
    infoPlist: {
      NSLocationWhenInUseUsageDescription: 'Laventir uses your location to unlock spots you visit.',
    },
  },
  android: {
    package: APP_ID,
    // Nothing from the app goes into phone backups, including the login.
    allowBackup: false,
    // Drawing over other apps is only needed by the developer tools.
    blockedPermissions: IS_DEV ? [] : ['android.permission.SYSTEM_ALERT_WINDOW'],
    adaptiveIcon: {
      backgroundColor: '#0B8B88',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    'expo-font',
    // Dev server QR codes always open the development app.
    ['expo-dev-client', { addGeneratedScheme: IS_DEV }],
    '@maplibre/maplibre-react-native',
    ['expo-secure-store', { configureAndroidBackup: false, faceIDPermission: false }],
    [
      'expo-location',
      { locationWhenInUsePermission: 'Laventir uses your location to unlock spots you visit.' },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Laventir uses your photos so you can share the places you discover.',
        cameraPermission: 'Laventir uses your camera so you can take photos of the places you discover.',
        microphonePermission: false,
      },
    ],
    [
      'expo-splash-screen',
      { backgroundColor: '#0B8B88', image: './assets/images/splash-icon.png', imageWidth: 180 },
    ],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  owner: 'zuhayrk13',
  extra: { eas: { projectId: PROJECT_ID } },
};

export default config;
