import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { readSplit } from '../db/queries';
import { t } from '../i18n/uk';
import { useTheme } from '../state/ThemeContext';
import { calculateSplit } from '../split/calculate';
import { splitTitle } from '../split/labels';
import { formatKop, formatKopPlain } from '../split/money';
import { settleSplit } from '../split/settle';
import { settleTrip, type TripReceipt, type TripSettlement } from '../split/trip';
import { radius, spacing } from '../theme';

type TripState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; trip: TripSettlement; titles: string[]; skipped: number };

async function loadTrip(splitIds: number[]): Promise<TripState> {
  const splits = await Promise.all(splitIds.map((id) => readSplit(id)));
  const receipts: TripReceipt[] = [];
  const titles: string[] = [];
  let skipped = 0;
  for (const split of splits) {
    if (split.participants.length === 0) {
      skipped += 1;
      continue;
    }
    const result = calculateSplit(split.participants, split.items, split.tipPercent);
    const settlement = settleSplit(result, split.payerId, split.paidIds);
    if (!settlement) {
      skipped += 1;
      continue;
    }
    titles.push(splitTitle(split));
    receipts.push({
      payerName: settlement.payerName,
      debts: settlement.debts.map((debt) => ({ fromName: debt.fromName, amountKop: debt.amountKop, paid: debt.paid })),
    });
  }
  return { status: 'ready', trip: settleTrip(receipts), titles, skipped };
}

function tripText(trip: TripSettlement): string {
  const lines = ['ДілиЧек · спільні борги'];
  if (trip.transfers.length === 0) lines.push(t.tripAllEven);
  for (const transfer of trip.transfers) {
    lines.push(`${transfer.fromName} → ${transfer.toName} ${formatKopPlain(transfer.amountKop)} ₴`);
  }
  return lines.join('\n');
}

export function TripScreen({ route }: { route: { params: { splitIds: number[] } } }) {
  const { colors } = useTheme();
  const [state, setState] = useState<TripState>({ status: 'loading' });
  const [copied, setCopied] = useState(false);
  const idsKey = route.params.splitIds.join(',');

  useEffect(() => {
    let cancelled = false;
    const ids = idsKey ? idsKey.split(',').map(Number) : [];
    loadTrip(ids)
      .then((next) => {
        if (!cancelled) setState(next);
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ status: 'error', message: err instanceof Error ? err.message : t.missingSplit });
      });
    return () => {
      cancelled = true;
    };
  }, [idsKey]);

  if (state.status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  if (state.status === 'error') {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Text style={{ color: colors.danger }}>{state.message}</Text>
      </View>
    );
  }

  const { trip, titles, skipped } = state;
  const balances = [...trip.balances].sort((a, b) => b[1] - a[1]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.list}>
        <Text style={{ color: colors.muted }}>{t.tripReceipts(titles.length)}</Text>
        <Text style={{ color: colors.text }} numberOfLines={3}>
          {titles.join(' · ')}
        </Text>
        {skipped > 0 ? <Text style={{ color: colors.danger }}>{t.tripNoPayer(skipped)}</Text> : null}
        <Text style={{ color: colors.muted, fontSize: 12 }}>{t.tripHint}</Text>

        <Text style={[styles.section, { color: colors.text }]}>{t.tripTransfers}</Text>
        {trip.transfers.length === 0 ? (
          <Text style={{ color: colors.accent, fontWeight: '700' }}>{t.tripAllEven}</Text>
        ) : (
          trip.transfers.map((transfer) => (
            <View
              key={`${transfer.fromName}-${transfer.toName}`}
              style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Text style={{ color: colors.text, flex: 1, fontWeight: '700' }}>
                {transfer.fromName} → {transfer.toName}
              </Text>
              <Text style={{ color: colors.accent, fontWeight: '800' }}>{formatKop(transfer.amountKop)}</Text>
            </View>
          ))
        )}

        <View style={styles.actions}>
          <Pressable
            onPress={() => {
              void Clipboard.setStringAsync(tripText(trip)).then(() => setCopied(true));
            }}
            accessibilityRole="button"
            style={[styles.action, { backgroundColor: colors.accentSoft }]}
          >
            <Ionicons name="copy-outline" size={16} color={colors.accent} />
            <Text style={{ color: colors.accent, fontWeight: '800' }}>{copied ? t.copied : t.chatText}</Text>
          </Pressable>
          <Pressable
            onPress={() => void Share.share({ message: tripText(trip) })}
            accessibilityRole="button"
            style={[styles.action, { backgroundColor: colors.accentSoft }]}
          >
            <Ionicons name="share-social-outline" size={16} color={colors.accent} />
            <Text style={{ color: colors.accent, fontWeight: '800' }}>{t.share}</Text>
          </Pressable>
        </View>

        <Text style={[styles.section, { color: colors.text }]}>{t.tripBalances}</Text>
        {balances.map(([name, amount]) => (
          <View key={name} style={styles.balance}>
            <Text style={{ color: colors.text, flex: 1 }}>{name}</Text>
            <Text style={{ color: amount < 0 ? colors.danger : colors.accent, fontWeight: '700' }}>
              {amount > 0 ? '+' : ''}
              {formatKop(amount)}
            </Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  list: { padding: spacing.lg, gap: spacing.sm },
  section: { fontSize: 16, fontWeight: '800', marginTop: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  action: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  balance: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
});
