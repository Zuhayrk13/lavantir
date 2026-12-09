import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, palette, Text } from '@/ui';

export default function Welcome() {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient
      colors={[palette.lagoon, palette.lagoonDeep, palette.forest]}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      style={[styles.fill, { paddingTop: insets.top + 64, paddingBottom: insets.bottom + 24 }]}>
      <Animated.View entering={FadeInDown.duration(700).springify()} style={styles.hero}>
        <Text variant="label" style={styles.onDark}>
          Mauritius · Moris
        </Text>
        <Text variant="display" style={[styles.onDark, { fontSize: 56, lineHeight: 62 }]}>
          Laventir
        </Text>
        <Text variant="body" style={[styles.onDark, { fontSize: 18, lineHeight: 26, opacity: 0.9 }]}>
          Discover Mauritius, one spot at a time.
        </Text>
      </Animated.View>
      <Animated.View entering={FadeInUp.delay(250).duration(600).springify()} style={styles.actions}>
        <Button
          title="Create account"
          onPress={() => router.push('/sign-up')}
          style={{ backgroundColor: palette.white }}
          variant="secondary"
        />
        <Button title="I have an account" onPress={() => router.push('/sign-in')} variant="ghost" style={styles.ghost} />
      </Animated.View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, paddingHorizontal: 24, justifyContent: 'space-between' },
  hero: { gap: 12 },
  onDark: { color: palette.white },
  actions: { gap: 12 },
  ghost: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' },
});
