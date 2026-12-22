import { Modal, Pressable, StyleSheet, View, type AlertButton } from 'react-native';
import { create } from 'zustand';

import { Text } from './Text';
import { useTheme } from './theme/ThemeProvider';

type Dialog = { id: number; title: string; message?: string; buttons: AlertButton[] };

const useDialogs = create<{ queue: Dialog[] }>(() => ({ queue: [] }));
let nextId = 0;

/** Same call as React Native's Alert, which does nothing in a browser. */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    const dialog = { id: nextId++, title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] };
    useDialogs.setState((s) => ({ queue: [...s.queue, dialog] }));
  },
};

/** Draws the dialogs, one at a time. Once, at the root of the app. */
export function AlertHost() {
  const theme = useTheme();
  const dialog = useDialogs((s) => s.queue[0]);
  if (!dialog) return null;
  const press = (button?: AlertButton) => {
    useDialogs.setState((s) => ({ queue: s.queue.filter((d) => d.id !== dialog.id) }));
    button?.onPress?.();
  };
  const cancel = dialog.buttons.find((b) => b.style === 'cancel') ?? (dialog.buttons.length === 1 ? dialog.buttons[0] : undefined);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => cancel && press(cancel)}>
      <View style={styles.backdrop}>
        <View role="alertdialog" aria-label={dialog.title} style={[styles.box, { backgroundColor: theme.colors.surface }]}>
          <Text variant="heading">{dialog.title}</Text>
          {dialog.message ? <Text color="textMuted">{dialog.message}</Text> : null}
          <View style={styles.buttons}>
            {dialog.buttons.map((b, i) => (
              <Pressable
                key={i}
                accessibilityRole="button"
                onPress={() => press(b)}
                style={({ pressed }) => [styles.button, { opacity: pressed ? 0.6 : 1 }]}>
                <Text variant="heading" color={b.style === 'destructive' ? 'accent' : b.style === 'cancel' ? 'textMuted' : 'primary'}>
                  {b.text ?? 'OK'}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  box: { width: '100%', maxWidth: 380, borderRadius: 24, padding: 22, gap: 8 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6, marginTop: 8 },
  button: { paddingHorizontal: 12, paddingVertical: 10 },
});
