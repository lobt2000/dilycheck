import type { Settlement, SplitResult } from './types';

export function settleSplit(
  result: SplitResult,
  payerId: string | null,
  paidIds: readonly string[] = [],
): Settlement | null {
  if (!payerId) return null;
  const payer = result.people.find((person) => person.id === payerId);
  if (!payer) return null;

  const debts = result.people
    .filter((person) => person.id !== payerId && person.totalKop > 0)
    .map((person) => ({
      fromId: person.id,
      fromName: person.name,
      toId: payer.id,
      toName: payer.name,
      amountKop: person.totalKop,
      paid: paidIds.includes(person.id),
    }));

  return {
    payerId: payer.id,
    payerName: payer.name,
    debts,
    debtKop: debts.reduce((sum, debt) => sum + debt.amountKop, 0),
    remainingKop: debts.reduce((sum, debt) => sum + (debt.paid ? 0 : debt.amountKop), 0),
  };
}
