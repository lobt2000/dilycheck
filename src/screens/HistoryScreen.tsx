import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { memo, useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n/uk';
import { enterSplitWorkspace } from '../navigation';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { formatDay } from '../split/dates';
import { formatKop } from '../split/money';
import type { HistorySplit } from '../db/queries';
import { spacing, type ThemeColors } from '../theme';
import { confirmAction } from '../ui/confirm';

const HistoryRow = memo(function HistoryRow({
  row,
  colors,
  onOpen,
  onDelete,
}: {
  row: HistorySplit;
  colors: ThemeColors;
  onOpen: (row: HistorySplit) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <Pressable
      onPress={() => onOpen(row)}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <View style={styles.body}>
        <Text style={{ color: colors.muted }}>
          {formatDay(row.boughtAt ?? row.createdAt)}
          {row.isActive ? ` · ${t.historyCurrent}` : ''}
        </Text>
        <Text style={{ color: colors.text, fontWeight: '800' }}>
          {row.receiptId ? `Чек #${row.receiptId}` : (row.title ?? 'Чек')}
        </Text>
        <Text style={{ color: colors.muted }} numberOfLines={2}>
          {row.peopleNames.join(', ') || 'Немає учасників'}
        </Text>
        {row.payerName ? (
          <Text style={{ color: colors.muted }}>
            {t.paidReceipt}: {row.payerName}
          </Text>
        ) : null}
      </View>
      <View style={styles.side}>
        <Text style={{ color: colors.accent, fontWeight: '800' }}>{formatKop(row.totalKop)}</Text>
        <Pressable
          onPress={() => confirmAction(t.deleteSplit, undefined, 'Видалити', () => onDelete(row.id))}
          hitSlop={8}
        >
          <Ionicons name="trash-outline" size={18} color={colors.muted} />
        </Pressable>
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
    reset: (state: { index: number; routes: { name: 'Home' | 'Split' }[] }) => void;
  };
  route: { params: { from: 'home' | 'split' } };
}) {
  const { colors } = useTheme();
  const { history, refreshHistory, openSplit, removeSplit } = useSplit();
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refreshHistory();
    }, [refreshHistory]),
  );

  const leaveHistory = useCallback(() => {
    if (route.params.from === 'home') {
      enterSplitWorkspace(navigation);
      return;
    }
    navigation.goBack();
  }, [navigation, route.params.from]);

  const onOpen = useCallback(
    (row: HistorySplit) => {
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
    [leaveHistory, openSplit],
  );

  const onDelete = useCallback(
    (id: number) => {
      void removeSplit(id);
    },
    [removeSplit],
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['bottom']}>
      <FlatList
        data={history}
        keyExtractor={(row) => String(row.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          error ? (
            <Text style={{ color: colors.danger }}>{error}</Text>
          ) : history.length === 0 ? (
            <Text style={{ color: colors.muted }}>{t.historyEmpty}</Text>
          ) : undefined
        }
        renderItem={({ item }) => (
          <HistoryRow row={item} colors={colors} onOpen={onOpen} onDelete={onDelete} />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { padding: spacing.lg, gap: spacing.sm },
  card: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 18,
    borderWidth: 1,
  },
  body: { flex: 1, gap: 4 },
  side: { alignItems: 'flex-end', gap: spacing.sm },
});
