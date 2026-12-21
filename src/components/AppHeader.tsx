import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n/uk';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { formatKop } from '../split/money';
import { radius, spacing } from '../theme';

function formatReceiptDate(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return value;
  return `${match[3]}.${match[2]}.${match[1]}`;
}

export function AppHeader({ onTheme }: { onTheme: () => void }) {
  const { colors } = useTheme();
  const { split, result } = useSplit();
  const total =
    result?.totalKop ??
    split?.items.reduce((sum, item) => sum + item.lineTotalKop, 0) ??
    0;

  return (
    <View style={styles.wrap}>
      <View style={styles.brand}>
        <View style={[styles.icon, { backgroundColor: colors.hero }]}>
          <Ionicons name="receipt" size={16} color={colors.onHero} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>{t.app}</Text>
          <Text style={[styles.meta, { color: colors.muted }]} numberOfLines={2}>
            {split?.receiptId ? `Чек #${split.receiptId}` : 'Новий чек'}
            {split?.boughtAt ? ` · ${formatReceiptDate(split.boughtAt)}` : ''}
          </Text>
        </View>
      </View>
      <View style={styles.right}>
        <Pressable onPress={onTheme} style={[styles.themeBtn, { backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name="contrast" size={16} color={colors.text} />
        </Pressable>
        <View style={[styles.pill, { backgroundColor: colors.pill }]}>
          <Text style={[styles.pillLabel, { color: colors.accent }]}>{t.total}</Text>
          <Text style={[styles.pillValue, { color: colors.accent }]}>{formatKop(total)}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800' },
  meta: { fontSize: 12, marginTop: 2 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pill: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, alignItems: 'flex-end' },
  pillLabel: { fontSize: 10, fontWeight: '700' },
  pillValue: { fontSize: 16, fontWeight: '800' },
  themeBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
