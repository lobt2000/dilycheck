import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { TabScreen } from '../components/TabScreen';
import { t } from '../i18n/uk';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { chatSummary, formatPercent, personMessage } from '../split/calculate';
import { formatKop, formatKopPlain } from '../split/money';
import type { PersonTotal } from '../split/types';
import { radius, spacing } from '../theme';

const TIP_PRESETS = [0, 5, 10, 15];

function peopleLabel(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} учасник`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} учасники`;
  return `${count} учасників`;
}

function parsePercent(input: string): number | null {
  const normalized = input.trim().replace(',', '.').replace('%', '');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return value <= 100 ? value : null;
}

export function SummaryScreen() {
  const { colors } = useTheme();
  const { split, result, settlement, updateJar, updatePayer, updateTip, markDebtPaid } = useSplit();
  const [jarOpen, setJarOpen] = useState(false);
  const [jar, setJar] = useState(split?.jarUrl ?? '');
  const [tipOpen, setTipOpen] = useState(false);
  const [tipDraft, setTipDraft] = useState('');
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

  const tipPercent = split?.tipPercent ?? 0;
  const customTip = tipPercent > 0 && !TIP_PRESETS.includes(tipPercent);
  const jarUrl = split?.jarUrl ?? null;
  const payerName = settlement?.payerName ?? null;

  const summaryText = () => (result ? chatSummary(result, jarUrl, formatKopPlain, settlement) : '');

  const copyChat = async () => {
    if (!result) return;
    await Clipboard.setStringAsync(summaryText());
    setToast(t.chatCopied);
  };

  const shareChat = async () => {
    if (!result) return;
    await Share.share({ message: summaryText() });
  };

  const sharePerson = async (person: PersonTotal) => {
    await Share.share({ message: personMessage(person, formatKopPlain, payerName, jarUrl) });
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

  const tipValue = parsePercent(tipDraft);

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
            {result && result.tipKop > 0 ? (
              <View style={[styles.tile, { backgroundColor: colors.heroTile }]}>
                <Text style={[styles.tileLabel, { color: colors.onHero }]}>{t.tips}</Text>
                <Text style={[styles.tileValue, { color: colors.onHero }]}>{formatKop(result.tipKop)}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => void copyChat()}
            accessibilityRole="button"
            style={[styles.action, { backgroundColor: colors.accentSoft }]}
          >
            <Ionicons name="copy-outline" size={16} color={colors.accent} />
            <Text style={{ color: colors.accent, fontWeight: '800' }}>{t.chatText}</Text>
          </Pressable>
          <Pressable
            onPress={() => void shareChat()}
            accessibilityRole="button"
            accessibilityLabel={t.share}
            style={[styles.iconAction, { backgroundColor: colors.accentSoft }]}
          >
            <Ionicons name="share-social-outline" size={18} color={colors.accent} />
          </Pressable>
          <Pressable
            onPress={() => void onBank()}
            onLongPress={() => {
              setJar(split?.jarUrl ?? '');
              setJarOpen(true);
            }}
            accessibilityRole="button"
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

        {split && split.items.length > 0 ? (
          <View style={styles.payerBlock}>
            <View style={styles.sectionRow}>
              <Text style={[styles.section, { color: colors.text }]}>{t.tips}</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{t.tipsNote}</Text>
            </View>
            <View style={styles.chips}>
              {TIP_PRESETS.map((percent) => {
                const on = tipPercent === percent;
                return (
                  <Pressable
                    key={percent}
                    onPress={() => void updateTip(percent)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    style={[
                      styles.tipChip,
                      { backgroundColor: on ? colors.accentSoft : colors.surface, borderColor: on ? colors.accent : colors.border },
                    ]}
                  >
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{percent}%</Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => {
                  setTipDraft(customTip ? formatPercent(tipPercent) : '');
                  setTipOpen(true);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: customTip }}
                style={[
                  styles.tipChip,
                  {
                    backgroundColor: customTip ? colors.accentSoft : colors.surface,
                    borderColor: customTip ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>
                  {customTip ? `${formatPercent(tipPercent)}%` : t.tipCustom}
                </Text>
              </Pressable>
            </View>
          </View>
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
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: on ? colors.accentSoft : colors.surface,
                        borderColor: on ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <Avatar name={person.name} color={person.color} textColor={colors.text} size={28} />
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{person.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {settlement && settlement.debts.length > 0 ? (
          <View style={styles.payerBlock}>
            <View style={styles.sectionRow}>
              <Text style={[styles.section, { color: colors.text }]}>{t.whoOwes}</Text>
              <Text style={{ color: settlement.remainingKop === 0 ? colors.accent : colors.muted, fontWeight: '700' }}>
                {settlement.remainingKop === 0
                  ? t.allPaid
                  : `${t.debtRemaining}: ${formatKop(settlement.remainingKop)}`}
              </Text>
            </View>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{t.markPaidHint}</Text>
            {settlement.debts.map((debt) => (
              <Pressable
                key={`${debt.fromId}-${debt.toId}`}
                onPress={() => void markDebtPaid(debt.fromId, !debt.paid)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: debt.paid }}
                style={[
                  styles.debtRow,
                  { backgroundColor: colors.surface, borderColor: debt.paid ? colors.accent : colors.border },
                ]}
              >
                <Ionicons
                  name={debt.paid ? 'checkmark-circle' : 'ellipse-outline'}
                  size={20}
                  color={debt.paid ? colors.accent : colors.muted}
                />
                <Text
                  style={{
                    color: debt.paid ? colors.muted : colors.text,
                    flex: 1,
                    fontWeight: '700',
                    textDecorationLine: debt.paid ? 'line-through' : 'none',
                  }}
                >
                  {debt.fromName} → {debt.toName}
                </Text>
                <Text style={{ color: debt.paid ? colors.muted : colors.accent, fontWeight: '800' }}>
                  {debt.paid ? t.debtPaid : formatKop(debt.amountKop)}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <Text style={[styles.section, { color: colors.text }]}>{t.whoPays}</Text>

        {(result?.people ?? []).map((person) => {
          const stored = peopleById.get(person.id);
          return (
            <View key={person.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.personRow}>
                <Avatar name={person.name} color={stored?.color ?? colors.accentSoft} textColor={colors.text} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: colors.text }]}>{person.name}</Text>
                  {split?.payerId === person.id ? (
                    <Text style={{ color: colors.muted, fontWeight: '700' }}>{t.paidReceipt}</Text>
                  ) : null}
                </View>
                <Text style={[styles.due, { color: colors.accent }]}>{formatKop(person.totalKop)}</Text>
                <Pressable
                  onPress={() => void sharePerson(person)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t.sharePerson(person.name)}
                >
                  <Ionicons name="paper-plane-outline" size={18} color={colors.muted} />
                </Pressable>
              </View>
              <View style={[styles.breakdown, { backgroundColor: colors.bg }]}>
                <View style={styles.line}>
                  <Text style={{ color: colors.muted, flex: 1 }}>{t.sharedPart}</Text>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>{formatKop(person.sharedKop)}</Text>
                </View>
                {person.personalItems.map((item, index) => (
                  <View key={`${person.id}-${index}`} style={styles.line}>
                    <View style={[styles.mark, { backgroundColor: colors.accent }]} />
                    <Text style={{ color: colors.muted, flex: 1 }} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{formatKop(item.amountKop)}</Text>
                  </View>
                ))}
                {person.tipKop > 0 ? (
                  <View style={styles.line}>
                    <Text style={{ color: colors.muted, flex: 1 }}>{t.tips}</Text>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{formatKop(person.tipKop)}</Text>
                  </View>
                ) : null}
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
              autoCorrect={false}
              keyboardType="url"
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

      <Modal visible={tipOpen} transparent animationType="fade" onRequestClose={() => setTipOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setTipOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.surface }]} onPress={() => undefined}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>{t.tips}, %</Text>
            <TextInput
              value={tipDraft}
              onChangeText={setTipDraft}
              placeholder="12,5"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
              autoFocus
              style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }]}
            />
            <Pressable
              disabled={tipValue == null}
              onPress={() => {
                if (tipValue == null) return;
                void updateTip(tipValue).then(() => setTipOpen(false));
              }}
              style={[styles.save, { backgroundColor: tipValue == null ? colors.border : colors.accent }]}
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
  iconAction: { width: 48, minHeight: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  section: { fontSize: 16, fontWeight: '800', marginTop: spacing.xs },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm },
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
  tipChip: { borderWidth: 1, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 14 },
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
