import { Ionicons } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { ItemCard } from '../components/ItemCard';
import { ItemSheet } from '../components/ItemSheet';
import { TabScreen } from '../components/TabScreen';
import { t } from '../i18n/uk';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { itemsTotalKop } from '../split/labels';
import { formatKop } from '../split/money';
import type { SplitItem } from '../split/types';
import { radius, spacing } from '../theme';

type Filter = 'all' | 'shared' | 'personal';

export function CheckScreen() {
  const { colors } = useTheme();
  const { split, loadExample } = useSplit();
  const [filter, setFilter] = useState<Filter>('all');
  const [active, setActive] = useState<SplitItem | null>(null);
  const onOpenItem = useCallback((item: SplitItem) => setActive(item), []);

  const items = split?.items;
  const itemsKop = useMemo(() => itemsTotalKop(items ?? []), [items]);
  // Imported receipts remember their total, so later edits or deletions are visible.
  const changedFromReceipt =
    !!split &&
    (split.source === 'qr' || split.source === 'csv' || split.source === 'xml') &&
    split.receiptTotalKop > 0 &&
    itemsKop !== split.receiptTotalKop;
  const peopleCount = split?.participants.length ?? 0;
  const namesById = useMemo(() => {
    const names = new Map<string, string>();
    for (const person of split?.participants ?? []) names.set(person.id, person.name);
    return names;
  }, [split?.participants]);

  const { sharedCount, personalCount, visible } = useMemo(() => {
    const list = items ?? [];
    let shared = 0;
    for (const item of list) {
      if (item.mode === 'shared') shared += 1;
    }
    const personal = list.length - shared;
    const next =
      filter === 'shared'
        ? list.filter((item) => item.mode === 'shared')
        : filter === 'personal'
          ? list.filter((item) => item.mode === 'selected')
          : list;
    return { sharedCount: shared, personalCount: personal, visible: next };
  }, [filter, items]);

  const ownerLabel = useCallback(
    (item: SplitItem) => {
      if (item.mode === 'shared') return `${t.shared} (${peopleCount})`;
      return item.shares
        .map((share) => namesById.get(share.participantId))
        .filter(Boolean)
        .join(', ');
    },
    [namesById, peopleCount],
  );

  return (
    <TabScreen withImport>
      {({ openImport }) => (
        <>
          <View style={styles.filters}>
            {(
              [
                ['all', `${t.filters.all} (${items?.length ?? 0})`],
                ['shared', `${t.filters.shared} (${sharedCount})`],
                ['personal', `${t.filters.personal} (${personalCount})`],
              ] as const
            ).map(([id, label]) => {
              const on = filter === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => setFilter(id)}
                  style={[
                    styles.filter,
                    {
                      backgroundColor: on ? colors.surfaceAlt : colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }} numberOfLines={1}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <FlatList
            data={(items?.length ?? 0) === 0 ? [] : visible}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            ListHeaderComponent={
              <View style={styles.headerBlock}>
                <View style={[styles.hint, { backgroundColor: colors.accentSoft }]}>
                  <Ionicons name="hand-left-outline" size={18} color={colors.accent} />
                  <Text style={{ color: colors.text, flex: 1 }}>{t.hint}</Text>
                </View>
                {split?.warning ? <Text style={{ color: colors.danger }}>{split.warning}</Text> : null}
                {changedFromReceipt ? (
                  <Text style={{ color: colors.muted }}>
                    {t.itemsChanged(formatKop(itemsKop), formatKop(split.receiptTotalKop))}
                  </Text>
                ) : null}
                {(items?.length ?? 0) === 0 ? (
                  <View style={[styles.empty, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.emptyTitle, { color: colors.text }]}>{t.emptyTitle}</Text>
                    <Text style={{ color: colors.muted }}>{t.emptyBody}</Text>
                    <Pressable onPress={openImport}>
                      <Text style={{ color: colors.accent, fontWeight: '800' }}>{t.scan}</Text>
                    </Pressable>
                    <Pressable onPress={() => void loadExample()}>
                      <Text style={{ color: colors.accent }}>{t.loadExample}</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            }
            renderItem={({ item }) => (
              <ItemCard
                item={item}
                peopleCount={peopleCount}
                ownerLabel={ownerLabel(item)}
                colors={colors}
                onPress={onOpenItem}
              />
            )}
          />
          <ItemSheet key={active?.id ?? 'none'} item={active} onClose={() => setActive(null)} />
        </>
      )}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', gap: 6, paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  filter: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  list: { paddingHorizontal: spacing.lg, paddingBottom: 96, gap: spacing.sm },
  headerBlock: { gap: spacing.sm },
  hint: { borderRadius: radius.lg, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  empty: { borderRadius: radius.md, padding: spacing.lg, gap: spacing.sm },
  emptyTitle: { fontSize: 18, fontWeight: '800' },
});
