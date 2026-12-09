import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Laventir',
  slug: 'laventir',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'laventir',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'com.laventir.app',
    icon: './assets/expo.icon',
    infoPlist: {
      NSLocationWhenInUseUsageDescription: 'Laventir uses your location to unlock spots you visit.',
    },
  },
  android: {
    package: 'com.laventir.app',
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    'expo-font',
    '@rnmapbox/maps',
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
      { backgroundColor: '#0FB5AE', image: './assets/images/splash-icon.png', imageWidth: 76 },
    ],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  owner: 'zuhayrk13',
  extra: { eas: { projectId: '01b72a03-e1d4-4143-b637-5b0cd45d50f9' } },
};

export default config;
