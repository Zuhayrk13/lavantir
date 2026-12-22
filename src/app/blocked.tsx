import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBlocked, useModeration, useUser } from '@/data/hooks';
import { Avatar, Button, Card, Text, toast, useTheme } from '@/ui';
import { Alert } from '@/ui/alert';
import { goBack } from '@/lib/goBack';

function BlockedRow({ id }: { id: string }) {
  const { data: user } = useUser(id);
  const { unblock } = useModeration();
  const name = user?.displayName ?? 'Someone';
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
      {user ? <Avatar user={user} size={40} /> : null}
      <Text variant="heading" style={{ flex: 1, fontSize: 15 }}>
        {name}
      </Text>
      <Button
        title="Unblock"
        variant="secondary"
        onPress={() =>
          unblock(id).then(
            () => toast(`${name} is unblocked`, 'checkmark-circle'),
            (e: Error) => Alert.alert('Could not unblock', e.message),
          )
        }
      />
    </Card>
  );
}

export default function BlockedScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data: ids = [], loading } = useBlocked();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 8, borderColor: theme.colors.border }]}>
        <Pressable onPress={goBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={theme.colors.text} />
        </Pressable>
        <Text variant="heading">Blocked people</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: insets.bottom + 40 }}>
        {!loading && !ids.length ? (
          <Text color="textMuted">You haven’t blocked anyone. You can block someone from the ⋯ menu on their posts.</Text>
        ) : null}
        {ids.map((id) => (
          <BlockedRow key={id} id={id} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
