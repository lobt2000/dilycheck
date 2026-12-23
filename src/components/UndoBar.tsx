import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../i18n/uk';
import { useSplit } from '../state/SplitContext';
import { darkColors, radius, spacing } from '../theme';

// The bar is always dark, so it uses the dark theme's accent in both themes.
/** Snackbar shown for a few seconds after a delete, with a button that puts it back. */
export function UndoBar() {
  const insets = useSafeAreaInsets();
  const { undo, undoDelete, dismissUndo } = useSplit();
  if (!undo) return null;

  return (
    <View
      style={[styles.bar, { bottom: insets.bottom + 72 }]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <Pressable onPress={dismissUndo} style={styles.message}>
        <Text style={styles.text} numberOfLines={2}>
          {undo.message}
        </Text>
      </Pressable>
      <Pressable onPress={() => void undoDelete()} hitSlop={8} accessibilityRole="button">
        <Text style={styles.action}>
          {t.undo}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: '#2C322E',
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    elevation: 6,
  },
  message: { flex: 1 },
  text: { color: '#FFFFFF', fontWeight: '600' },
  action: { fontWeight: '800', color: darkColors.accent },
});
