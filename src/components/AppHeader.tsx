import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n/uk';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { formatDay } from '../split/dates';
import { itemsTotalKop, splitTitle } from '../split/labels';
import { formatKop } from '../split/money';
import { radius, spacing } from '../theme';

export function AppHeader({
  onHome,
  onTheme,
  onHistory,
}: {
  onHome: () => void;
  onTheme: () => void;
  onHistory: () => void;
}) {
  const { colors } = useTheme();
  const { split, result } = useSplit();
  const total = result?.totalKop ?? (split ? itemsTotalKop(split.items) : 0);

  return (
    <View style={styles.wrap}>
      <View style={styles.brand}>
        <View style={[styles.icon, { backgroundColor: colors.hero }]}>
          <Ionicons name="receipt" size={16} color={colors.onHero} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>{t.app}</Text>
          <Text style={[styles.meta, { color: colors.muted }]} numberOfLines={2}>
            {split?.receiptId ? splitTitle(split) : t.newReceipt}
            {split?.boughtAt ? ` · ${formatDay(split.boughtAt)}` : ''}
          </Text>
        </View>
      </View>
      <View style={styles.right}>
        <Pressable onPress={onHome} accessibilityRole="button" accessibilityLabel={t.home} style={[styles.themeBtn, { backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name="home-outline" size={16} color={colors.text} />
        </Pressable>
        <Pressable onPress={onHistory} accessibilityRole="button" accessibilityLabel={t.history} style={[styles.themeBtn, { backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name="time-outline" size={16} color={colors.text} />
        </Pressable>
        <Pressable onPress={onTheme} accessibilityRole="button" accessibilityLabel={t.theme} style={[styles.themeBtn, { backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name="contrast" size={16} color={colors.text} />
        </Pressable>
        <View
          style={[styles.pill, { backgroundColor: colors.pill }]}
          accessible
          accessibilityLabel={`${t.total}: ${formatKop(total)}`}
        >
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
