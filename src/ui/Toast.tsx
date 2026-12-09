import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import type { ComponentProps } from 'react';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { Text } from './Text';
import { useTheme } from './theme/ThemeProvider';

type IconName = ComponentProps<typeof Ionicons>['name'];
type ToastState = { id: number; message: string; icon?: IconName } | null;

const useToastStore = create<{ toast: ToastState; show(message: string, icon?: IconName): void; clear(id: number): void }>(
  (set) => ({
    toast: null,
    show: (message, icon) => set({ toast: { id: Date.now(), message, icon } }),
    clear: (id) => set((s) => (s.toast?.id === id ? { toast: null } : s)),
  }),
);

/** Show a short message at the top of the screen. */
export const toast = (message: string, icon?: IconName) => useToastStore.getState().show(message, icon);

export function ToastHost() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const current = useToastStore((s) => s.toast);
  const clear = useToastStore((s) => s.clear);

  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => clear(current.id), 2200);
    return () => clearTimeout(t);
  }, [current, clear]);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', paddingTop: insets.top + 64 }]}>
      {current ? (
        <Animated.View key={current.id} entering={FadeInUp.springify().damping(16)} exiting={FadeOutUp.duration(200)}>
          <BlurView
            intensity={90}
            tint={theme.dark ? 'dark' : 'light'}
            style={[styles.toast, { borderColor: theme.colors.border }]}>
            {current.icon ? <Ionicons name={current.icon} size={16} color={theme.colors.primary} /> : null}
            <Text variant="caption" style={{ fontSize: 14 }}>
              {current.message}
            </Text>
          </BlurView>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
});
