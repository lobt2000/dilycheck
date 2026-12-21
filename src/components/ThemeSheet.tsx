import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n/uk';
import { useTheme, type ThemePreference } from '../state/ThemeContext';
import { radius, spacing } from '../theme';

const OPTIONS: { id: ThemePreference; label: string }[] = [
  { id: 'light', label: t.themeLight },
  { id: 'dark', label: t.themeDark },
  { id: 'system', label: t.themeSystem },
];

export function ThemeSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors, preference, setPreference } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <Text style={[styles.title, { color: colors.text }]}>{t.theme}</Text>
          {OPTIONS.map((option) => (
            <Pressable
              key={option.id}
              onPress={() => {
                setPreference(option.id);
                onClose();
              }}
              style={[
                styles.row,
                { backgroundColor: preference === option.id ? colors.accentSoft : colors.surfaceAlt },
              ]}
            >
              <Text style={{ color: colors.text, fontWeight: '700' }}>{option.label}</Text>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { padding: spacing.lg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, gap: spacing.sm },
  title: { fontSize: 18, fontWeight: '800', marginBottom: spacing.sm },
  row: { padding: spacing.md, borderRadius: radius.md },
});
