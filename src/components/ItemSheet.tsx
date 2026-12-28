import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { t } from '../i18n/uk';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { itemShareAmounts } from '../split/calculate';
import { applyItemEdit, itemEditFields, type EditedFields, type ItemEdit } from '../split/editItem';
import { formatKop } from '../split/money';
import type { SplitItem, SplitMode } from '../split/types';
import { radius, spacing } from '../theme';
import { Avatar } from './Avatar';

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

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState<ItemEdit | null>(() => (item ? itemEditFields(item) : null));

  const edited = useMemo<{ fields: EditedFields | null; error: string | null }>(() => {
    if (!item || !edit || !editing) return { fields: null, error: null };
    try {
      return { fields: applyItemEdit(item, edit), error: null };
    } catch (err) {
      return { fields: null, error: err instanceof Error ? err.message : t.saveFailed };
    }
  }, [item, edit, editing]);
  const base = useMemo(() => (item && edited.fields ? { ...item, ...edited.fields } : item), [item, edited.fields]);

  const selectedIds = Object.keys(selected);
  const canSplitByQty = !!base && base.qty > 1 && Number.isInteger(base.qty);
  const effectiveSplitMode: SplitMode =
    mode === 'shared' ? 'equal' : splitMode === 'quantity' && !canSplitByQty ? 'equal' : splitMode;

  const draft = useMemo<SplitItem | null>(() => {
    if (!base) return null;
    return {
      ...base,
      mode,
      splitMode: effectiveSplitMode,
      shares:
        mode === 'shared'
          ? []
          : Object.entries(selected).map(([participantId, share]) => ({ participantId, ...share })),
    };
  }, [base, mode, effectiveSplitMode, selected]);

  const amounts = useMemo(
    () => (draft && split ? itemShareAmounts(draft, split.participants) : new Map<string, number>()),
    [draft, split],
  );
  const perPerson = amounts.size > 0 ? Math.max(...amounts.values()) : 0;

  if (!item || !split || !draft || !edit) return null;

  const qtyAssigned = selectedIds.reduce((sum, id) => sum + (selected[id]?.qty ?? 0), 0);
  const qtyMismatch =
    mode === 'selected' && effectiveSplitMode === 'quantity' && Math.abs(qtyAssigned - draft.qty) > 0.0001;
  const canSave =
    !saving && !edited.error && (mode === 'shared' || (selectedIds.length > 0 && !qtyMismatch));
  const editInput = [styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg }];
  const setField = (key: keyof ItemEdit) => (value: string) =>
    setEdit((current) => (current ? { ...current, [key]: value } : current));

  const toggle = (id: string) => {
    setMode('selected');
    setSelected((current) => {
      const next = { ...current };
      if (next[id]) delete next[id];
      else next[id] = { qty: 1, weight: 1 };
      return next;
    });
  };

  const step = (id: string, delta: 1 | -1) =>
    setSelected((current) => {
      const share = current[id] ?? { qty: 1, weight: 1 };
      const next =
        effectiveSplitMode === 'quantity'
          ? { ...share, qty: Math.max(0, share.qty + delta) }
          : { ...share, weight: Math.max(1, share.weight + delta) };
      return { ...current, [id]: next };
    });

  const runAndClose = async (action: () => Promise<void>) => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.saveFailed);
      setSaving(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.head}>
            <Text style={[styles.title, { color: colors.text }]}>{draft.name}</Text>
            <Text style={[styles.price, { color: colors.accent }]}>{formatKop(draft.lineTotalKop)}</Text>
          </View>
          <Pressable onPress={() => setEditing((current) => !current)} accessibilityRole="button">
            <Text style={{ color: colors.accent, fontWeight: '700' }}>
              {editing ? t.editItemDone : t.editItem}
            </Text>
          </Pressable>
          {editing ? (
            <View style={styles.editBlock}>
              <TextInput
                value={edit.name}
                onChangeText={setField('name')}
                placeholder={t.itemName}
                placeholderTextColor={colors.muted}
                style={editInput}
              />
              <View style={styles.editRow}>
                <TextInput
                  value={edit.qty}
                  onChangeText={setField('qty')}
                  placeholder={t.itemQty}
                  placeholderTextColor={colors.muted}
                  keyboardType="decimal-pad"
                  accessibilityLabel={t.itemQty}
                  style={[editInput, styles.flex]}
                />
                <TextInput
                  value={edit.price}
                  onChangeText={setField('price')}
                  placeholder={t.itemPrice}
                  placeholderTextColor={colors.muted}
                  keyboardType="decimal-pad"
                  accessibilityLabel={t.itemPrice}
                  style={[editInput, styles.flex]}
                />
                <TextInput
                  value={edit.discount}
                  onChangeText={setField('discount')}
                  placeholder={t.itemDiscount}
                  placeholderTextColor={colors.muted}
                  keyboardType="decimal-pad"
                  accessibilityLabel={t.itemDiscount}
                  style={[editInput, styles.flex]}
                />
              </View>
              {edited.error ? <Text style={{ color: colors.danger }}>{edited.error}</Text> : null}
            </View>
          ) : null}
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
          {effectiveSplitMode === 'equal' ? (
            <View style={[styles.per, { backgroundColor: colors.accentSoft }]}>
              <Text style={{ color: colors.text }}>{t.perPerson}:</Text>
              <Text style={{ color: colors.accent, fontWeight: '800' }}>{formatKop(perPerson)}</Text>
            </View>
          ) : null}
          {mode === 'selected' && canSplitByQty ? (
            <View style={styles.modeRow}>
              <Pressable onPress={() => setSplitMode('quantity')}>
                <Text style={{ color: effectiveSplitMode === 'quantity' ? colors.accent : colors.muted, fontWeight: '700' }}>
                  {t.quantity}
                </Text>
              </Pressable>
              <Pressable onPress={() => setSplitMode('weight')}>
                <Text style={{ color: effectiveSplitMode === 'weight' ? colors.accent : colors.muted, fontWeight: '700' }}>
                  {t.weights}
                </Text>
              </Pressable>
              <Pressable onPress={() => setSplitMode('equal')}>
                <Text style={{ color: effectiveSplitMode === 'equal' ? colors.accent : colors.muted, fontWeight: '700' }}>
                  {t.equal}
                </Text>
              </Pressable>
            </View>
          ) : mode === 'selected' ? (
            <Pressable onPress={() => setSplitMode(effectiveSplitMode === 'weight' ? 'equal' : 'weight')}>
              <Text style={{ color: colors.accent, fontWeight: '700' }}>
                {effectiveSplitMode === 'weight' ? t.weightsOn : t.weightsOff}
              </Text>
            </Pressable>
          ) : null}
          <ScrollView style={{ maxHeight: 280 }}>
            <View style={styles.grid}>
              {split.participants.map((person) => {
                const on = mode === 'shared' || Boolean(selected[person.id]);
                const share = selected[person.id];
                const stepping = mode === 'selected' && Boolean(share) && effectiveSplitMode !== 'equal';
                const amount = amounts.get(person.id);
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
                    <Avatar name={person.name} color={person.color} textColor={colors.text} size={28} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '700' }} numberOfLines={1}>
                        {person.name}
                      </Text>
                      {on && amount != null ? (
                        <Text style={{ color: colors.muted, fontSize: 12 }}>{formatKop(amount)}</Text>
                      ) : null}
                    </View>
                    <Ionicons name={on ? 'checkmark-circle-outline' : 'ellipse-outline'} size={18} color={colors.accent} />
                    {stepping && share ? (
                      <View style={styles.stepper}>
                        <Pressable onPress={() => step(person.id, -1)} hitSlop={8}>
                          <Text style={{ color: colors.text, fontSize: 18 }}>−</Text>
                        </Pressable>
                        <Text style={{ color: colors.text, minWidth: 18, textAlign: 'center' }}>
                          {effectiveSplitMode === 'quantity' ? share.qty : share.weight}
                        </Text>
                        <Pressable onPress={() => step(person.id, 1)} hitSlop={8}>
                          <Text style={{ color: colors.text, fontSize: 18 }}>+</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          {qtyMismatch ? <Text style={{ color: colors.danger }}>{t.qtyMismatch}</Text> : null}
          {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
          <View style={styles.actions}>
            <Pressable onPress={onClose} style={[styles.btn, { backgroundColor: colors.surfaceAlt }]}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>{t.cancel}</Text>
            </Pressable>
            <Pressable
              disabled={!canSave}
              onPress={() => void runAndClose(() => saveAssignment(draft))}
              style={[styles.btn, { backgroundColor: canSave ? colors.accent : colors.border }]}
            >
              <Text style={{ color: colors.onAccent, fontWeight: '800' }}>{t.save}</Text>
            </Pressable>
          </View>
          <Pressable disabled={saving} onPress={() => void runAndClose(() => removeItem(item.id))}>
            <Text style={{ color: colors.danger, textAlign: 'center' }}>{t.deleteItemAction}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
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
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', gap: spacing.sm },
  editBlock: { gap: spacing.sm },
  editRow: { flexDirection: 'row', gap: spacing.sm },
  // minWidth: 0 lets three inputs share a row on web, where an input has its own minimum width.
  flex: { flex: 1, minWidth: 0 },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10 },
  btn: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.pill },
});
