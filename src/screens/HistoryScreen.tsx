import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n/uk';
import { enterSplitWorkspace } from '../navigation';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { formatDay } from '../split/dates';
import { splitTitle } from '../split/labels';
import { formatKop } from '../split/money';
import type { HistorySplit } from '../db/queries';
import { radius, spacing, type ThemeColors } from '../theme';

function searchText(row: HistorySplit): string {
  return [
    splitTitle(row),
    row.receiptId ?? '',
    formatDay(row.boughtAt ?? row.createdAt),
    row.payerName ?? '',
    ...row.peopleNames,
  ]
    .join(' ')
    .toLocaleLowerCase('uk');
}

const HistoryRow = memo(function HistoryRow({
  row,
  colors,
  selecting,
  selected,
  onOpen,
  onDelete,
}: {
  row: HistorySplit;
  colors: ThemeColors;
  selecting: boolean;
  selected: boolean;
  onOpen: (row: HistorySplit) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <Pressable
      onPress={() => onOpen(row)}
      accessibilityRole={selecting ? 'checkbox' : 'button'}
      accessibilityState={selecting ? { checked: selected } : undefined}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: selected ? colors.accent : colors.border },
      ]}
    >
      {selecting ? (
        <Ionicons
          name={selected ? 'checkmark-circle' : 'ellipse-outline'}
          size={22}
          color={selected ? colors.accent : colors.muted}
        />
      ) : null}
      <View style={styles.body}>
        <Text style={{ color: colors.muted }}>
          {formatDay(row.boughtAt ?? row.createdAt)}
          {row.isActive ? ` · ${t.historyCurrent}` : ''}
        </Text>
        <Text style={{ color: colors.text, fontWeight: '800' }}>{splitTitle(row)}</Text>
        <Text style={{ color: colors.muted }} numberOfLines={2}>
          {row.peopleNames.join(', ') || t.noPeopleYet}
        </Text>
        {row.payerName ? (
          <Text style={{ color: colors.muted }}>
            {t.paidReceipt}: {row.payerName}
          </Text>
        ) : null}
      </View>
      <View style={styles.side}>
        <Text style={{ color: colors.accent, fontWeight: '800' }}>{formatKop(row.totalKop)}</Text>
        {selecting ? null : (
          <Pressable
            onPress={() => onDelete(row.id)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`${t.delete}: ${splitTitle(row)}`}
          >
            <Ionicons name="trash-outline" size={18} color={colors.muted} />
          </Pressable>
        )}
      </View>
    </Pressable>
  );
});

export function HistoryScreen({
  navigation,
  route,
}: {
  navigation: {
    goBack: () => void;
    navigate: (name: 'Trip', params: { splitIds: number[] }) => void;
    reset: (state: { index: number; routes: { name: 'Home' | 'Split' }[] }) => void;
  };
  route: { params: { from: 'home' | 'split' } };
}) {
  const { colors } = useTheme();
  const { history, refreshHistory, openSplit, removeSplit } = useSplit();
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  useFocusEffect(
    useCallback(() => {
      void refreshHistory();
    }, [refreshHistory]),
  );

  const index = useMemo(() => history.map((row) => ({ row, text: searchText(row) })), [history]);
  const visible = useMemo(() => {
    const words = query.trim().toLocaleLowerCase('uk').split(/\s+/).filter(Boolean);
    if (words.length === 0) return history;
    return index.filter(({ text }) => words.every((word) => text.includes(word))).map(({ row }) => row);
  }, [history, index, query]);

  const leaveHistory = useCallback(() => {
    if (route.params.from === 'home') {
      enterSplitWorkspace(navigation);
      return;
    }
    navigation.goBack();
  }, [navigation, route.params.from]);

  const onOpen = useCallback(
    (row: HistorySplit) => {
      if (selecting) {
        setSelectedIds((current) =>
          current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id],
        );
        return;
      }
      setError(null);
      if (row.isActive) {
        leaveHistory();
        return;
      }
      void openSplit(row.id)
        .then(() => leaveHistory())
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : t.missingSplit);
        });
    },
    [leaveHistory, openSplit, selecting],
  );

  // Deleting shows an undo bar instead of a confirmation dialog.
  const onDelete = useCallback(
    (id: number) => {
      void removeSplit(id);
    },
    [removeSplit],
  );

  const toggleSelecting = () => {
    setSelecting((current) => !current);
    setSelectedIds([]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['bottom']}>
      <FlatList
        data={visible}
        keyExtractor={(row) => String(row.id)}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.header}>
            {history.length > 0 ? (
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t.searchHistory}
                placeholderTextColor={colors.muted}
                autoCorrect={false}
                clearButtonMode="while-editing"
                accessibilityLabel={t.searchHistory}
                style={[styles.search, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]}
              />
            ) : null}
            {history.length > 1 ? (
              <Pressable onPress={toggleSelecting} accessibilityRole="button">
                <Text style={{ color: colors.accent, fontWeight: '700' }}>
                  {selecting ? t.tripCancel : t.tripMode}
                </Text>
              </Pressable>
            ) : null}
            {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
            {history.length === 0 ? (
              <Text style={{ color: colors.muted }}>{t.historyEmpty}</Text>
            ) : visible.length === 0 ? (
              <Text style={{ color: colors.muted }}>{t.historyNoMatch}</Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <HistoryRow
            row={item}
            colors={colors}
            selecting={selecting}
            selected={selectedIds.includes(item.id)}
            onOpen={onOpen}
            onDelete={onDelete}
          />
        )}
      />
      {selecting ? (
        <Pressable
          disabled={selectedIds.length < 2}
          onPress={() => navigation.navigate('Trip', { splitIds: selectedIds })}
          accessibilityRole="button"
          style={[styles.tripBtn, { backgroundColor: selectedIds.length < 2 ? colors.border : colors.accent }]}
        >
          <Text style={{ color: colors.onAccent, fontWeight: '800' }}>{t.tripOpen(selectedIds.length)}</Text>
        </Pressable>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 96 },
  header: { gap: spacing.sm },
  search: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 18,
    borderWidth: 1,
  },
  body: { flex: 1, gap: 4 },
  side: { alignItems: 'flex-end', gap: spacing.sm },
  tripBtn: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: radius.pill,
  },
});
