import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useSession } from '@/data/hooks';
import { ProfileView } from '@/features/profile/ProfileView';
import { palette } from '@/ui';

export default function ProfileScreen() {
  const user = useSession((s) => s.user);
  if (!user) return null;
  return (
    <ProfileView
      userId={user.id}
      header={
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
          <Pressable
            onPress={() => router.push('/settings')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="settings-outline" size={20} color={palette.white} />
          </Pressable>
        </View>
      }
    />
  );
}
