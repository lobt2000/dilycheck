import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { equalShareKop } from '../split/calculate';
import { formatKop, formatKopPlain } from '../split/money';
import type { SplitItem } from '../split/types';
import { radius, spacing, type ThemeColors } from '../theme';

function qtyText(qty: number) {
  return String(qty).replace('.', ',');
}

function perPersonKop(item: SplitItem, peopleCount: number) {
  if (item.mode === 'shared') return equalShareKop(item.lineTotalKop, Math.max(peopleCount, 1));
  if (item.splitMode !== 'equal' || item.shares.length === 0) return null;
  return equalShareKop(item.lineTotalKop, item.shares.length);
}

export const ItemCard = memo(function ItemCard({
  item,
  peopleCount,
  ownerLabel,
  colors,
  onPress,
}: {
  item: SplitItem;
  peopleCount: number;
  ownerLabel: string;
  colors: ThemeColors;
  onPress: (item: SplitItem) => void;
}) {
  const each = perPersonKop(item, peopleCount);
  const title =
    item.qty !== 1 ? `${item.name} (${qtyText(item.qty)} × ${formatKopPlain(item.unitPriceKop)})` : item.name;

  return (
    <Pressable
      onPress={() => onPress(item)}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <View style={styles.cardTop}>
        <Text style={[styles.itemName, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.itemTotal, { color: colors.text }]}>{formatKop(item.lineTotalKop)}</Text>
      </View>
      {item.discountKop ? (
        <Text style={{ color: colors.muted, fontSize: 12 }}>знижка {formatKop(item.discountKop)}</Text>
      ) : null}
      <View style={styles.cardBottom}>
        <View style={[styles.owner, { backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name="people-outline" size={13} color={colors.muted} />
          <Text style={{ color: colors.muted, fontSize: 12 }}>{ownerLabel}</Text>
        </View>
        {each != null ? (
          <Text style={{ color: colors.muted, fontSize: 12 }}>{formatKopPlain(each)} ₴/ос</Text>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 18, padding: spacing.md, gap: 8 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  itemName: { flex: 1, fontWeight: '700', fontSize: 15 },
  itemTotal: { fontWeight: '800', fontSize: 15 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  owner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexShrink: 1,
  },
});
