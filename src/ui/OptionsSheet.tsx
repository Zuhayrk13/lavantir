import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FLOATING } from './layout';
import { Text } from './Text';
import { useTheme } from './theme/ThemeProvider';

export type SheetOption = {
  label: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  destructive?: boolean;
  onPress(): void;
};

/** A simple bottom menu (Android alerts can only hold three buttons). */
export function OptionsSheet({
  visible,
  title,
  options,
  onClose,
}: {
  visible: boolean;
  title?: string;
  options: SheetOption[];
  onClose(): void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close menu" />
      <View style={{ flex: 1 }} pointerEvents="none" />
      <View style={[styles.sheet, FLOATING, { backgroundColor: theme.colors.surface, paddingBottom: insets.bottom + 12 }]}>
        <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
        {title ? (
          <Text variant="label" color="textMuted" style={{ paddingHorizontal: 20, paddingVertical: 8 }}>
            {title}
          </Text>
        ) : null}
        {options.map((o) => {
          const color = o.destructive ? theme.colors.accent : theme.colors.text;
          return (
            <Pressable
              key={o.label}
              accessibilityRole="button"
              onPress={() => {
                onClose();
                o.onPress();
              }}
              style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.colors.surfaceElevated : 'transparent' }]}>
              {o.icon ? <Ionicons name={o.icon} size={20} color={color} /> : null}
              <Text style={{ color, fontSize: 16 }}>{o.label}</Text>
            </Pressable>
          );
        })}
        <Pressable onPress={onClose} accessibilityRole="button" style={styles.row}>
          <Text color="textMuted" style={{ fontSize: 16 }}>
            Cancel
          </Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 8 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 15 },
});
