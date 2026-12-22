import { Tabs } from 'expo-router/js-tabs';

import { FloatingTabBar } from '@/features/navigation/FloatingTabBar';
import { COLUMN } from '@/ui/layout';

/** Pages with text and lists; the map always fills the window. */
const column = { sceneStyle: COLUMN };

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <FloatingTabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="feed" options={column} />
      <Tabs.Screen name="leaderboard" options={column} />
      <Tabs.Screen name="profile" options={column} />
    </Tabs>
  );
}
