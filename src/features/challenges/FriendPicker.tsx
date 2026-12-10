import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import { useFriends } from '@/data/hooks';
import { haptics } from '@/lib/haptics';
import { Avatar, Text, useTheme } from '@/ui';

/** People you follow or who follow you, with checkboxes. */
export function FriendPicker({
  selected,
  onToggle,
  exclude,
}: {
  selected: Set<string>;
  onToggle(id: string): void;
  /** People already in the challenge. */
  exclude?: Set<string>;
}) {
  const theme = useTheme();
  const { data, loading, error } = useFriends();
  const friends = (data ?? []).filter((f) => !exclude?.has(f.id));

  if (!friends.length) {
    return (
      <Text variant="caption" color="textMuted">
        {error
          ? error.message
          : loading
            ? 'Loading friends…'
            : data?.length
              ? 'All your friends are already in.'
              : 'Follow people to invite them here. You can also share the challenge code with anyone who has the app.'}
      </Text>
    );
  }
  return (
    <View>
      {friends.map((f) => {
        const checked = selected.has(f.id);
        return (
          <Pressable
            key={f.id}
            onPress={() => {
              haptics.select();
              onToggle(f.id);
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            accessibilityLabel={f.displayName}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 8,
              opacity: pressed ? 0.6 : 1,
            })}>
            <Avatar user={f} size={36} />
            <Text style={{ flex: 1 }} numberOfLines={1}>
              {f.displayName}
            </Text>
            <Ionicons
              name={checked ? 'checkbox' : 'square-outline'}
              size={24}
              color={checked ? theme.colors.primary : theme.colors.textMuted}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
