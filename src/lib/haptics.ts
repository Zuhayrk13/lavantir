import * as Haptics from 'expo-haptics';

import { usePrefs } from '@/data/prefs';

const on = () => usePrefs.getState().haptics;

/** Haptic feedback that respects the "Haptics" setting. */
export const haptics = {
  select: () => on() && Haptics.selectionAsync().catch(() => {}),
  light: () => on() && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  medium: () => on() && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
  success: () => on() && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  warning: () => on() && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}),
};
