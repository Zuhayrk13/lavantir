import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { useEffect } from 'react';
import { Linking, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { aerialImageUrl } from '@/lib/spotImage';
import { Button, palette, Text } from '@/ui';
import { COLUMN } from '@/ui/layout';
import { androidAppUrl } from '@/lib/androidApp';

/** Le Morne Brabant and its lagoon from above. */
const HERO_CENTER: [number, number] = [57.318, -20.46];

const FEATURES: { icon: ComponentProps<typeof Ionicons>['name']; title: string; text: string }[] = [
  { icon: 'map', title: 'Bring the island to life', text: 'Visit a spot and watch it light up on your 3D map.' },
  { icon: 'camera', title: 'Share what you find', text: 'Post photos and follow other explorers.' },
  { icon: 'trophy', title: 'Earn badges, climb the ranks', text: 'Waterfalls, peaks, beaches: collect them all.' },
];

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const appUrl = androidAppUrl();
  const { width, height } = useWindowDimensions();
  const drift = useSharedValue(0);
  const uri = aerialImageUrl('welcome-hero', HERO_CENTER, { width: Math.min(width, 640), height: Math.min(height, 1280), zoom: 12.6 });

  useEffect(() => {
    drift.value = withRepeat(withTiming(1, { duration: 24000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [drift]);
  const heroStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1.08 + drift.value * 0.14 }, { translateX: (drift.value - 0.5) * 30 }],
  }));

  return (
    <View style={[styles.fill, { backgroundColor: palette.forest }]}>
      <Animated.View style={[StyleSheet.absoluteFill, heroStyle]}>
        <LinearGradient colors={[palette.lagoon, palette.lagoonDeep, palette.forest]} style={StyleSheet.absoluteFill} />
        {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={800} /> : null}
      </Animated.View>
      <LinearGradient
        colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0)', 'rgba(5,30,28,0.75)', 'rgba(5,30,28,0.96)']}
        locations={[0, 0.25, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.fill, styles.content, COLUMN, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}>
        <Animated.View entering={FadeInDown.duration(800).springify()} style={{ gap: 6 }}>
          <Text variant="label" style={styles.onDark}>
            Mauritius · Moris
          </Text>
          <Text variant="display" style={[styles.onDark, { fontSize: 58, lineHeight: 64 }]}>
            Laventir
          </Text>
          <Text style={[styles.onDark, { fontSize: 18, lineHeight: 26, opacity: 0.92 }]}>
            Discover Mauritius, one spot at a time.
          </Text>
        </Animated.View>

        <View style={{ flex: 1 }} />

        <View style={{ gap: 14, marginBottom: 28 }}>
          {FEATURES.map((f, i) => (
            <Animated.View key={f.title} entering={FadeInUp.delay(300 + i * 140).duration(600).springify()} style={styles.feature}>
              <View style={styles.featureIcon}>
                <Ionicons name={f.icon} size={18} color={palette.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="heading" style={[styles.onDark, { fontSize: 15, lineHeight: 20 }]}>
                  {f.title}
                </Text>
                <Text variant="caption" style={{ color: 'rgba(255,255,255,0.75)' }}>
                  {f.text}
                </Text>
              </View>
            </Animated.View>
          ))}
        </View>

        <Animated.View entering={FadeInUp.delay(750).duration(600).springify()} style={{ gap: 12 }}>
          <Button
            title="Start exploring"
            onPress={() => router.push('/sign-up')}
            style={{ backgroundColor: palette.white }}
            variant="secondary"
            icon={<Ionicons name="compass" size={18} color={palette.n900} />}
          />
          <Button title="I already have an account" onPress={() => router.push('/sign-in')} variant="onImage" />
          {appUrl ? <Button title="Get the Android app" onPress={() => Linking.openURL(appUrl)} variant="onImage" /> : null}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 24 },
  onDark: { color: palette.white },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
