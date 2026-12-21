import type { Settlement, SplitResult } from './types';

export function settleSplit(result: SplitResult, payerId: string | null): Settlement | null {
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
    }));

  return {
    payerId: payer.id,
    payerName: payer.name,
    debts,
    debtKop: debts.reduce((sum, debt) => sum + debt.amountKop, 0),
  };
}
