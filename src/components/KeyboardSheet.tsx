import { useEffect, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { radius, spacing } from '../theme';

export function KeyboardSheet({
  visible,
  onClose,
  backgroundColor,
  dismissOnBackdrop = false,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  backgroundColor: string;
  dismissOnBackdrop?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!visible) return;
    Keyboard.dismiss();
  }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      onShow={() => Keyboard.dismiss()}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Pressable
          style={styles.backdrop}
          onPress={dismissOnBackdrop ? onClose : undefined}
        >
          <Pressable style={[styles.sheet, { backgroundColor }]} onPress={Keyboard.dismiss}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={styles.content}
            >
              {children}
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '92%',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  content: { padding: spacing.lg, gap: spacing.sm },
});
