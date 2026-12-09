import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { ProfileView } from '@/features/profile/ProfileView';
import { palette } from '@/ui';

export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ProfileView
      userId={id}
      header={
        <View style={{ flexDirection: 'row' }}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="chevron-back" size={22} color={palette.white} />
          </Pressable>
        </View>
      }
    />
  );
}
