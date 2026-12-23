export type TripReceipt = {
  payerName: string;
  debts: { fromName: string; amountKop: number; paid: boolean }[];
};

export type TripTransfer = { fromName: string; toName: string; amountKop: number };

export type TripSettlement = {
  /** Positive: should receive money. Negative: should pay. Keyed by display name. */
  balances: Map<string, number>;
  transfers: TripTransfer[];
};

/** People are matched across receipts by name, ignoring case and surrounding spaces. */
function nameKey(name: string): string {
  return name.trim().toLocaleLowerCase('uk');
}

/**
 * Nets every unpaid debt from several receipts and pays the biggest debtor to the biggest
 * creditor until everyone is even. Greedy matching needs at most (people - 1) transfers.
 */
export function settleTrip(receipts: TripReceipt[]): TripSettlement {
  const display = new Map<string, string>();
  const balance = new Map<string, number>();
  const fromPayer = new Set<string>();
  // Prefer a spelling seen on a payer, then the first one seen.
  const touch = (name: string, asPayer = false) => {
    const key = nameKey(name);
    if (!display.has(key) || (asPayer && !fromPayer.has(key))) display.set(key, name.trim());
    if (asPayer) fromPayer.add(key);
    if (!balance.has(key)) balance.set(key, 0);
    return key;
  };

  for (const receipt of receipts) {
    const payer = touch(receipt.payerName, true);
    for (const debt of receipt.debts) {
      const from = touch(debt.fromName);
      if (debt.paid || debt.amountKop <= 0 || from === payer) continue;
      balance.set(from, (balance.get(from) ?? 0) - debt.amountKop);
      balance.set(payer, (balance.get(payer) ?? 0) + debt.amountKop);
    }
  }

  const byAmount = (a: { amount: number; key: string }, b: { amount: number; key: string }) =>
    b.amount - a.amount || a.key.localeCompare(b.key, 'uk');
  const creditors = [...balance]
    .filter(([, amount]) => amount > 0)
    .map(([key, amount]) => ({ key, amount }))
    .sort(byAmount);
  const debtors = [...balance]
    .filter(([, amount]) => amount < 0)
    .map(([key, amount]) => ({ key, amount: -amount }))
    .sort(byAmount);

  const transfers: TripTransfer[] = [];
  let c = 0;
  let d = 0;
  while (c < creditors.length && d < debtors.length) {
    const amount = Math.min(creditors[c].amount, debtors[d].amount);
    transfers.push({
      fromName: display.get(debtors[d].key) ?? debtors[d].key,
      toName: display.get(creditors[c].key) ?? creditors[c].key,
      amountKop: amount,
    });
    creditors[c].amount -= amount;
    debtors[d].amount -= amount;
    if (creditors[c].amount === 0) c += 1;
    if (debtors[d].amount === 0) d += 1;
  }

  const balances = new Map<string, number>();
  for (const [key, amount] of balance) balances.set(display.get(key) ?? key, amount);
  return { balances, transfers };
}
