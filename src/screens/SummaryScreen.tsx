import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { TabScreen } from '../components/TabScreen';
import { t } from '../i18n/uk';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { chatSummary } from '../split/calculate';
import { formatKop, formatKopPlain } from '../split/money';
import { radius, spacing } from '../theme';

function peopleLabel(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} учасник`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} учасники`;
  return `${count} учасників`;
}

export function SummaryScreen() {
  const { colors } = useTheme();
  const { split, result, settlement, updateJar, updatePayer } = useSplit();
  const [jarOpen, setJarOpen] = useState(false);
  const [jar, setJar] = useState(split?.jarUrl ?? '');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  const peopleById = useMemo(() => {
    const map = new Map<string, { color: string }>();
    for (const person of split?.participants ?? []) map.set(person.id, person);
    return map;
  }, [split?.participants]);

  const balanced = useMemo(
    () => !!result && result.people.reduce((sum, person) => sum + person.totalKop, 0) === result.totalKop,
    [result],
  );

  const copyChat = async () => {
    if (!result) return;
    await Clipboard.setStringAsync(
      chatSummary(result.people, result.totalKop, split?.jarUrl ?? null, formatKopPlain, settlement),
    );
    setToast(t.chatCopied);
  };

  const copyJar = async (url: string) => {
    await Clipboard.setStringAsync(url);
    setToast(t.jarCopied);
  };

  const onBank = async () => {
    const url = split?.jarUrl?.trim() ?? '';
    if (!url) {
      setJar('');
      setJarOpen(true);
      return;
    }
    await copyJar(url);
  };

  return (
    <TabScreen>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={[styles.hero, { backgroundColor: colors.hero }]}>
          <View style={styles.heroTop}>
            <Text style={[styles.heroLabel, { color: colors.onHero }]}>{t.receiptTotal}</Text>
            <View style={styles.heroBadge}>
              <Text style={[styles.heroBadgeText, { color: colors.onHero }]}>
                {peopleLabel(result?.people.length ?? split?.participants.length ?? 0)}
              </Text>
            </View>
          </View>
          <Text style={[styles.heroTotal, { color: colors.onHero }]}>{formatKop(result?.totalKop ?? 0)}</Text>
          <View style={styles.tiles}>
            <View style={[styles.tile, { backgroundColor: colors.heroTile }]}>
              <Text style={[styles.tileLabel, { color: colors.onHero }]}>{t.sharedGoods}</Text>
              <Text style={[styles.tileValue, { color: colors.onHero }]}>{formatKop(result?.sharedKop ?? 0)}</Text>
            </View>
            <View style={[styles.tile, { backgroundColor: colors.heroTile }]}>
              <Text style={[styles.tileLabel, { color: colors.onHero }]}>{t.personalGoods}</Text>
              <Text style={[styles.tileValue, { color: colors.onHero }]}>{formatKop(result?.personalKop ?? 0)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable onPress={() => void copyChat()} style={[styles.action, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="copy-outline" size={16} color={colors.accent} />
            <Text style={{ color: colors.accent, fontWeight: '800' }}>{t.chatText}</Text>
          </Pressable>
          <Pressable
            onPress={() => void onBank()}
            onLongPress={() => {
              setJar(split?.jarUrl ?? '');
              setJarOpen(true);
            }}
            style={[styles.action, { backgroundColor: colors.bank }]}
          >
            <Ionicons name="wallet-outline" size={16} color={colors.bankText} />
            <Text style={{ color: colors.bankText, fontWeight: '800' }}>{t.toBank}</Text>
          </Pressable>
        </View>

        {split?.jarUrl ? (
          <Pressable
            onPress={() => {
              setJar(split.jarUrl ?? '');
              setJarOpen(true);
            }}
          >
            <Text style={{ color: colors.muted }} numberOfLines={1}>
              {split.jarUrl}
            </Text>
          </Pressable>
        ) : null}

        {(split?.participants.length ?? 0) > 0 ? (
          <View style={styles.payerBlock}>
            <Text style={[styles.section, { color: colors.text }]}>{t.whoPaid}</Text>
            <View style={styles.chips}>
              {(split?.participants ?? []).map((person) => {
                const on = split?.payerId === person.id;
                return (
                  <Pressable
                    key={person.id}
                    onPress={() => void updatePayer(on ? null : person.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: on ? colors.accentSoft : colors.surface,
                        borderColor: on ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <View style={[styles.chipAvatar, { backgroundColor: person.color }]}>
                      <Text style={{ fontWeight: '800', color: colors.text }}>{person.name.slice(0, 1)}</Text>
                    </View>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{person.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {settlement ? (
          <View style={styles.payerBlock}>
            <Text style={[styles.section, { color: colors.text }]}>{t.whoOwes}</Text>
            {settlement.debts.map((debt) => (
              <View
                key={`${debt.fromId}-${debt.toId}`}
                style={[styles.debtRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Text style={{ color: colors.text, flex: 1, fontWeight: '700' }}>
                  {debt.fromName} → {debt.toName}
                </Text>
                <Text style={{ color: colors.accent, fontWeight: '800' }}>{formatKop(debt.amountKop)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <Text style={[styles.section, { color: colors.text }]}>{t.whoPays}</Text>

        {(result?.people ?? []).map((person) => {
          const stored = peopleById.get(person.id);
          return (
            <View key={person.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.personRow}>
                <View style={[styles.avatar, { backgroundColor: stored?.color ?? colors.accentSoft }]}>
                  <Text style={[styles.avatarText, { color: colors.text }]}>{person.name.slice(0, 1)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: colors.text }]}>{person.name}</Text>
                  {split?.payerId === person.id ? (
                    <Text style={{ color: colors.muted, fontWeight: '700' }}>{t.paidReceipt}</Text>
                  ) : null}
                </View>
                <Text style={[styles.due, { color: colors.accent }]}>{formatKop(person.totalKop)}</Text>
              </View>
              <View style={[styles.breakdown, { backgroundColor: colors.bg }]}>
                <View style={styles.line}>
                  <Text style={{ color: colors.muted, flex: 1 }}>{t.sharedPart}</Text>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>{formatKop(person.sharedKop)}</Text>
                </View>
                {person.personalItems.map((item) => (
                  <View key={`${person.id}-${item.name}`} style={styles.line}>
                    <View style={[styles.mark, { backgroundColor: colors.accent }]} />
                    <Text style={{ color: colors.muted, flex: 1 }} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{formatKop(item.amountKop)}</Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })}

        {result && !balanced ? <Text style={{ color: colors.danger }}>{t.mismatch}</Text> : null}
      </ScrollView>

      {toast ? (
        <View style={styles.toast} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      <Modal visible={jarOpen} transparent animationType="fade" onRequestClose={() => setJarOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setJarOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.surface }]} onPress={() => undefined}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>{t.jar}</Text>
            <TextInput
              value={jar}
              onChangeText={setJar}
              placeholder="https://"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
            />
            <Pressable
              onPress={() => {
                const next = jar.trim();
                void updateJar(next).then(() => {
                  setJarOpen(false);
                  if (next) void copyJar(next);
                  else setToast(t.jarMissing);
                });
              }}
              style={[styles.save, { backgroundColor: colors.accent }]}
            >
              <Text style={{ color: colors.onAccent, fontWeight: '800' }}>{t.save}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

    </TabScreen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md, paddingBottom: 40 },
  hero: { borderRadius: 28, padding: spacing.lg, gap: spacing.sm },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroLabel: { fontSize: 14, fontWeight: '600', opacity: 0.92 },
  heroBadge: { backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  heroBadgeText: { fontSize: 12, fontWeight: '700' },
  heroTotal: { fontSize: 36, fontWeight: '800', letterSpacing: -0.5 },
  tiles: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  tile: { flex: 1, borderRadius: radius.md, padding: spacing.md, gap: 4 },
  tileLabel: { fontSize: 12, opacity: 0.9 },
  tileValue: { fontSize: 16, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 10,
  },
  section: { fontSize: 16, fontWeight: '800', marginTop: spacing.xs },
  payerBlock: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  chipAvatar: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  debtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  card: { borderRadius: 22, borderWidth: 1, padding: spacing.md, gap: spacing.sm },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '800' },
  name: { fontSize: 18, fontWeight: '800' },
  due: { fontSize: 18, fontWeight: '800' },
  breakdown: { borderRadius: radius.md, padding: spacing.sm, gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { width: 3, height: 14, borderRadius: 2 },
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
    backgroundColor: '#2C322E',
    borderRadius: radius.pill,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  toastText: { color: '#FFFFFF', fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { padding: spacing.lg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, gap: spacing.sm },
  sheetTitle: { fontSize: 18, fontWeight: '800' },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10 },
  save: { alignItems: 'center', paddingVertical: 14, borderRadius: radius.pill },
});
