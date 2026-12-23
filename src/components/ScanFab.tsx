import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';
import { t } from '../i18n/uk';
import { useTheme } from '../state/ThemeContext';
import { radius, spacing } from '../theme';

export function ScanFab({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={t.importTitle} style={[styles.fab, { backgroundColor: colors.accentSoft }]}>
      <Ionicons name="qr-code-outline" size={18} color={colors.accent} />
      <Text style={{ color: colors.accent, fontWeight: '800' }}>{t.scan}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
