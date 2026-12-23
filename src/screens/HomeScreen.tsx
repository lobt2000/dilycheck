import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ImportSheet } from '../components/ImportSheet';
import { ThemeSheet } from '../components/ThemeSheet';
import { t } from '../i18n/uk';
import type { RootStackParamList } from '../navigation';
import { enterSplitWorkspace } from '../navigation';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { isRealCurrentSplit } from '../split/current';
import { formatDay } from '../split/dates';
import { itemsTotalKop, splitTitle } from '../split/labels';
import { formatKop } from '../split/money';
import { radius, spacing } from '../theme';

export function HomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const { split, result } = useSplit();
  const [themeOpen, setThemeOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const current = useMemo(() => {
    if (!split) return null;
    const candidate = {
      source: split.source,
      receiptId: split.receiptId,
      itemCount: split.items.length,
    };
    return isRealCurrentSplit(candidate) ? split : null;
  }, [split]);

  const total = result?.totalKop ?? (current ? itemsTotalKop(current.items) : 0);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <View style={styles.top}>
        <View style={styles.brand}>
          <View style={[styles.icon, { backgroundColor: colors.hero }]}>
            <Ionicons name="receipt" size={16} color={colors.onHero} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>{t.app}</Text>
        </View>
        <Pressable
          onPress={() => setThemeOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t.theme}
          style={[styles.themeBtn, { backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name="contrast" size={16} color={colors.text} />
        </Pressable>
      </View>

      <Text style={[styles.lead, { color: colors.muted }]}>{t.homeLead}</Text>

      {current ? (
        <Pressable
          onPress={() => navigation.navigate('Split')}
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Text style={{ color: colors.muted }}>{t.continueSplit}</Text>
          <Text style={{ color: colors.text, fontWeight: '800' }}>
            {splitTitle(current)}
          </Text>
          <Text style={{ color: colors.muted }}>
            {formatDay(current.boughtAt ?? current.createdAt)}
            {current.participants.length > 0 ? ` · ${current.participants.map((person) => person.name).join(', ')}` : ''}
          </Text>
          <Text style={{ color: colors.accent, fontWeight: '800' }}>{formatKop(total)}</Text>
        </Pressable>
      ) : null}

      <Pressable
        onPress={() => setImportOpen(true)}
        style={[styles.primary, { backgroundColor: colors.accent }]}
      >
        <Ionicons name="qr-code-outline" size={18} color={colors.onAccent} />
        <Text style={{ color: colors.onAccent, fontWeight: '800' }}>{t.scanReceipt}</Text>
      </Pressable>

      <Pressable
        onPress={() => navigation.navigate('History', { from: 'home' })}
        style={[styles.secondary, { backgroundColor: colors.accentSoft }]}
      >
        <Ionicons name="time-outline" size={18} color={colors.accent} />
        <Text style={{ color: colors.accent, fontWeight: '800' }}>{t.history}</Text>
      </Pressable>

      <ThemeSheet visible={themeOpen} onClose={() => setThemeOpen(false)} />
      <ImportSheet
        visible={importOpen}
        onClose={() => setImportOpen(false)}
        onScan={() => {
          setImportOpen(false);
          navigation.navigate('Scan');
        }}
        onLookup={(payload) => navigation.navigate('Lookup', { payload })}
        onImported={() => enterSplitWorkspace(navigation)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: spacing.lg },
  top: {
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800' },
  themeBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  lead: { fontSize: 16, marginBottom: spacing.lg },
  card: { borderWidth: 1, borderRadius: 18, padding: spacing.md, gap: 4, marginBottom: spacing.md },
  primary: {
    minHeight: 52,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: spacing.sm,
  },
  secondary: {
    minHeight: 52,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
