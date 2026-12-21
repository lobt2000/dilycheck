import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n/uk';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { equalShareKop } from '../split/calculate';
import { formatKop } from '../split/money';
import type { SplitItem, SplitMode } from '../split/types';
import { radius, spacing } from '../theme';

export function ItemSheet({ item, onClose }: { item: SplitItem | null; onClose: () => void }) {
  const { colors } = useTheme();
  const { split, saveAssignment, removeItem } = useSplit();
  const [mode, setMode] = useState<'shared' | 'selected'>(item?.mode ?? 'shared');
  const [splitMode, setSplitMode] = useState<SplitMode>(item?.splitMode ?? 'equal');
  const [selected, setSelected] = useState<Record<string, { qty: number; weight: number }>>(() => {
    const next: Record<string, { qty: number; weight: number }> = {};
    for (const share of item?.shares ?? []) {
      next[share.participantId] = { qty: share.qty, weight: share.weight };
    }
    return next;
  });

  const selectedIds = Object.keys(selected);
  const perPerson = useMemo(() => {
    if (!item) return 0;
    if (mode === 'shared') return equalShareKop(item.lineTotalKop, Math.max(split?.participants.length ?? 1, 1));
    if (selectedIds.length === 0) return 0;
    return equalShareKop(item.lineTotalKop, selectedIds.length);
  }, [item, mode, selectedIds.length, split?.participants.length]);

  if (!item || !split) return null;

  const qtyAssigned = selectedIds.reduce((sum, id) => sum + (selected[id]?.qty ?? 0), 0);
  const canSave =
    mode === 'shared' ||
    (selectedIds.length > 0 && (splitMode !== 'quantity' || Math.abs(qtyAssigned - item.qty) < 0.0001));

  const toggle = (id: string) => {
    setMode('selected');
    setSelected((current) => {
      const next = { ...current };
      if (next[id]) delete next[id];
      else next[id] = { qty: 1, weight: 1 };
      return next;
    });
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.head}>
            <Text style={[styles.title, { color: colors.text }]}>{item.name}</Text>
            <Text style={[styles.price, { color: colors.accent }]}>{formatKop(item.lineTotalKop)}</Text>
          </View>
          <Text style={{ color: colors.muted }}>{t.itemHint}</Text>
          <View style={[styles.segment, { backgroundColor: colors.surfaceAlt }]}>
            <Pressable
              onPress={() => setMode('shared')}
              style={[styles.segmentBtn, mode === 'shared' && { backgroundColor: colors.surface }]}
            >
              <Text style={{ color: colors.text, fontWeight: '700' }}>{t.allEqual}</Text>
            </Pressable>
            <Pressable
              onPress={() => setMode('selected')}
              style={[styles.segmentBtn, mode === 'selected' && { backgroundColor: colors.surface }]}
            >
              <Text style={{ color: colors.text, fontWeight: '700' }}>{t.selected}</Text>
            </Pressable>
          </View>
          <View style={[styles.per, { backgroundColor: colors.accentSoft }]}>
            <Text style={{ color: colors.text }}>{t.perPerson}:</Text>
            <Text style={{ color: colors.accent, fontWeight: '800' }}>{formatKop(perPerson)}</Text>
          </View>
          {mode === 'selected' && item.qty > 1 ? (
            <View style={styles.modeRow}>
              <Pressable onPress={() => setSplitMode('quantity')}>
                <Text style={{ color: splitMode === 'quantity' ? colors.accent : colors.muted, fontWeight: '700' }}>
                  {t.quantity}
                </Text>
              </Pressable>
              <Pressable onPress={() => setSplitMode('weight')}>
                <Text style={{ color: splitMode === 'weight' ? colors.accent : colors.muted, fontWeight: '700' }}>
                  {t.weights}
                </Text>
              </Pressable>
              <Pressable onPress={() => setSplitMode('equal')}>
                <Text style={{ color: splitMode === 'equal' ? colors.accent : colors.muted, fontWeight: '700' }}>
                  Порівну
                </Text>
              </Pressable>
            </View>
          ) : mode === 'selected' ? (
            <Pressable onPress={() => setSplitMode(splitMode === 'weight' ? 'equal' : 'weight')}>
              <Text style={{ color: colors.accent, fontWeight: '700' }}>
                {splitMode === 'weight' ? 'Частки увімкнено' : 'Увімкнути частки 2:1'}
              </Text>
            </Pressable>
          ) : null}
          <ScrollView style={{ maxHeight: 280 }}>
            <View style={styles.grid}>
              {split.participants.map((person) => {
                const on = mode === 'shared' || Boolean(selected[person.id]);
                const stepping = mode === 'selected' && Boolean(selected[person.id]) && splitMode !== 'equal';
                return (
                  <Pressable
                    key={person.id}
                    onPress={() => toggle(person.id)}
                    style={[
                      styles.chip,
                      stepping && styles.chipWide,
                      {
                        backgroundColor: on ? colors.accentSoft : colors.surface,
                        borderColor: on ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <View style={[styles.avatar, { backgroundColor: person.color }]}>
                      <Text style={{ fontWeight: '800', color: colors.text }}>{person.name.slice(0, 1)}</Text>
                    </View>
                    <Text style={{ color: colors.text, flex: 1, fontWeight: '700' }} numberOfLines={1}>
                      {person.name}
                    </Text>
                    <Ionicons name={on ? 'checkmark-circle-outline' : 'ellipse-outline'} size={18} color={colors.accent} />
                    {mode === 'selected' && selected[person.id] && splitMode !== 'equal' ? (
                      <View style={styles.stepper}>
                        <Pressable
                          onPress={() =>
                            setSelected((current) => ({
                              ...current,
                              [person.id]: {
                                qty: Math.max(0, (current[person.id]?.qty ?? 1) - 1),
                                weight: Math.max(1, (current[person.id]?.weight ?? 1) - 1),
                              },
                            }))
                          }
                        >
                          <Text style={{ color: colors.text, fontSize: 18 }}>−</Text>
                        </Pressable>
                        <Text style={{ color: colors.text, minWidth: 18, textAlign: 'center' }}>
                          {splitMode === 'quantity' ? selected[person.id].qty : selected[person.id].weight}
                        </Text>
                        <Pressable
                          onPress={() =>
                            setSelected((current) => ({
                              ...current,
                              [person.id]: {
                                qty: (current[person.id]?.qty ?? 0) + 1,
                                weight: (current[person.id]?.weight ?? 1) + 1,
                              },
                            }))
                          }
                        >
                          <Text style={{ color: colors.text, fontSize: 18 }}>+</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          {mode === 'selected' && splitMode === 'quantity' && Math.abs(qtyAssigned - item.qty) > 0.0001 ? (
            <Text style={{ color: colors.danger }}>{t.qtyMismatch}</Text>
          ) : null}
          <View style={styles.actions}>
            <Pressable onPress={onClose} style={[styles.btn, { backgroundColor: colors.surfaceAlt }]}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>{t.cancel}</Text>
            </Pressable>
            <Pressable
              disabled={!canSave}
              onPress={async () => {
                await saveAssignment({
                  ...item,
                  mode,
                  splitMode: mode === 'shared' ? 'equal' : splitMode,
                  shares:
                    mode === 'shared'
                      ? []
                      : selectedIds.map((id) => ({
                          participantId: id,
                          qty: selected[id].qty,
                          weight: selected[id].weight,
                        })),
                });
                onClose();
              }}
              style={[styles.btn, { backgroundColor: canSave ? colors.accent : colors.border }]}
            >
              <Text style={{ color: colors.onAccent, fontWeight: '800' }}>{t.save}</Text>
            </Pressable>
          </View>
          <Pressable
            onPress={async () => {
              await removeItem(item.id);
              onClose();
            }}
          >
            <Text style={{ color: colors.danger, textAlign: 'center' }}>Видалити позицію</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { padding: spacing.lg, borderTopLeftRadius: 28, borderTopRightRadius: 28, gap: spacing.sm },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, marginBottom: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  title: { flex: 1, fontSize: 18, fontWeight: '800' },
  price: { fontSize: 18, fontWeight: '800' },
  segment: { flexDirection: 'row', borderRadius: radius.pill, padding: 4 },
  segmentBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.pill },
  per: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between' },
  modeRow: { flexDirection: 'row', gap: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chipWide: { width: '100%' },
  chip: {
    width: '47%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  avatar: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', gap: spacing.sm },
  btn: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.pill },
});
