import { useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Spot } from '@/data/types';
import { TextField } from '@/features/auth/TextField';
import { PlaceRow } from '@/features/spot/PlaceRow';
import { Button, useTheme } from '@/ui';
import { COLUMN } from '@/ui/layout';

/** Full-screen list to hand-pick places. */
export function PlacePicker({
  visible,
  spots,
  discoveredIds,
  selected,
  onToggle,
  onClose,
}: {
  visible: boolean;
  spots: Spot[];
  discoveredIds: Set<string>;
  selected: Set<string>;
  onToggle(id: string): void;
  onClose(): void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return spots
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.region.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [spots, query]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: theme.colors.bg, paddingTop: insets.top + 12 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[{ flex: 1 }, COLUMN]}>
        <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
          <TextField label="Choose places" value={query} onChangeText={setQuery} placeholder="Search by name or district" />
        </View>
        <FlatList
          style={{ flex: 1 }}
          data={list}
          keyExtractor={(s) => s.id}
          keyboardShouldPersistTaps="handled"
          extraData={selected}
          renderItem={({ item }) => (
            <PlaceRow
              spot={item}
              discovered={discoveredIds.has(item.id)}
              checked={selected.has(item.id)}
              onPress={() => onToggle(item.id)}
            />
          )}
        />
        <View style={{ padding: 16, paddingBottom: insets.bottom + 12 }}>
          <Button title={selected.size ? `Done · ${selected.size} chosen` : 'Done'} onPress={onClose} />
        </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
