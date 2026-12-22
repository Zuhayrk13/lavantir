import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Text, useTheme } from '@/ui';
import { COLUMN } from '@/ui/layout';

const QUICK = ['Already on the map', 'Not a real place', 'Private or unsafe place', 'Photos don’t show the place'];

/** Ask for a rejection reason (the submitter sees it). Works on Android, unlike Alert.prompt. */
export function ReasonSheet({
  visible,
  title,
  onCancel,
  onSubmit,
}: {
  visible: boolean;
  title: string;
  onCancel(): void;
  onSubmit(reason: string): void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState('');
  const close = () => {
    setReason('');
    onCancel();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.35)' }]} onPress={close} accessibilityLabel="Cancel" />
        <View style={{ flex: 1 }} pointerEvents="none" />
        <View style={[styles.sheet, COLUMN, { backgroundColor: theme.colors.surface, paddingBottom: insets.bottom + 16 }]}>
          <Text variant="heading">{title}</Text>
          <Text variant="caption" color="textMuted">
            The person who sent it will see this reason.
          </Text>
          <View style={styles.quick}>
            {QUICK.map((q) => (
              <Pressable
                key={q}
                onPress={() => setReason(q)}
                style={[styles.chip, { borderColor: reason === q ? theme.colors.primary : theme.colors.border }]}>
                <Text variant="caption">{q}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Or write your own reason"
            placeholderTextColor={theme.colors.textMuted}
            multiline
            style={[
              theme.type.body,
              styles.input,
              { color: theme.colors.text, borderColor: theme.colors.border, borderRadius: theme.radii.md },
            ]}
          />
          <Button
            title="Reject"
            disabled={!reason.trim()}
            onPress={() => {
              onSubmit(reason.trim());
              setReason('');
            }}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1 },
  input: { minHeight: 70, padding: 12, borderWidth: 1, textAlignVertical: 'top' },
});
