import { Image } from 'expo-image';
import { View } from 'react-native';

import type { User } from '@/data/types';

import { darkEnoughForWhite, textOn } from './contrast';
import { Text } from './Text';
import { palette } from './theme/tokens';

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

export function Avatar({ user, size = 40 }: { user: Pick<User, 'displayName' | 'avatarColor'> & Pick<Partial<User>, 'avatarUrl'>; size?: number }) {
  if (user.avatarUrl) {
    return (
      <Image
        source={{ uri: user.avatarUrl }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: user.avatarColor }}
        contentFit="cover"
        transition={200}
        accessibilityLabel={user.displayName}
      />
    );
  }
  const ink = textOn(user.avatarColor);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: ink === palette.white ? darkEnoughForWhite(user.avatarColor) : user.avatarColor,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text variant="heading" style={{ color: ink, fontSize: size * 0.38, lineHeight: size * 0.5 }}>
        {initials(user.displayName)}
      </Text>
    </View>
  );
}
