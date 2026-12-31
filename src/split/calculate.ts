import type { Participant, PersonTotal, Settlement, SplitItem, SplitResult } from './types';

/** One person's message: what they owe and to whom. */
export function personMessage(
  person: PersonTotal,
  formatKopPlain: (kop: number) => string,
  payerName: string | null,
  jarUrl: string | null,
): string {
  const lines = [`${person.name}, твоя частка за чек: ${formatKopPlain(person.totalKop)} ₴`];
  if (payerName && payerName !== person.name) lines.push(`Переказати: ${payerName}`);
  if (jarUrl?.trim()) lines.push(jarUrl.trim());
  return lines.join('\n');
}

/** Splits a sum by weights to the exact kopiyka. */
export function allocate(totalKop: number, weights: number[]): number[] {
  const sum = weights.reduce((acc, weight) => acc + weight, 0);
  if (sum <= 0) {
    throw new Error('Немає часток для розподілу');
  }
  const exact = weights.map((weight) => (totalKop * weight) / sum);
  const result = exact.map(Math.floor);
  let leftover = totalKop - result.reduce((acc, value) => acc + value, 0);
  // Largest remainder first; ties keep participant order. Zero weights never get a kopeck.
  const order = exact
    .map((value, index) => ({ index, remainder: value - result[index] }))
    .filter(({ index }) => weights[index] > 0)
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let i = 0; leftover > 0; i = (i + 1) % order.length) {
    result[order[i].index] += 1;
    leftover -= 1;
  }
  return result;
}

function itemWeights(item: SplitItem, participants: Participant[]): { ids: string[]; weights: number[] } {
  if (item.mode === 'shared') {
    return {
      ids: participants.map((person) => person.id),
      weights: participants.map(() => 1),
    };
  }
  const allowed = new Set(participants.map((person) => person.id));
  const shares = item.shares.filter((share) => allowed.has(share.participantId));
  if (shares.length === 0) {
    throw new Error(`Позиція «${item.name}» не має учасників`);
  }
  if (item.splitMode === 'quantity') {
    return {
      ids: shares.map((share) => share.participantId),
      weights: shares.map((share) => share.qty),
    };
  }
  if (item.splitMode === 'weight') {
    return {
      ids: shares.map((share) => share.participantId),
      weights: shares.map((share) => share.weight),
    };
  }
  return {
    ids: shares.map((share) => share.participantId),
    weights: shares.map(() => 1),
  };
}

export function equalShareKop(totalKop: number, count: number): number {
  if (count <= 0) return 0;
  return Math.round(totalKop / count);
}

/** What each participant pays for one item, in participant order. Empty when nobody is assigned. */
export function itemShareAmounts(item: SplitItem, participants: Participant[]): Map<string, number> {
  const amounts = new Map<string, number>();
  if (participants.length === 0) return amounts;
  let weights: { ids: string[]; weights: number[] };
  try {
    weights = itemWeights(item, participants);
  } catch {
    return amounts;
  }
  if (weights.weights.reduce((acc, weight) => acc + weight, 0) <= 0) return amounts;
  const parts = allocate(item.lineTotalKop, weights.weights);
  weights.ids.forEach((id, index) => amounts.set(id, parts[index]));
  return amounts;
}

export function tipKopFor(baseKop: number, tipPercent: number): number {
  if (!(tipPercent > 0) || baseKop <= 0) return 0;
  return Math.round((baseKop * tipPercent) / 100);
}

export function formatPercent(value: number): string {
  return String(Math.round(value * 100) / 100).replace('.', ',');
}

export function calculateSplit(participants: Participant[], items: SplitItem[], tipPercent = 0): SplitResult {
  if (participants.length === 0) {
    throw new Error('Додайте хоча б одного учасника');
  }

  const people = new Map<string, PersonTotal>(
    participants.map((person) => [
      person.id,
      {
        id: person.id,
        name: person.name,
        sharedKop: 0,
        personalKop: 0,
        tipKop: 0,
        totalKop: 0,
        personalNames: [],
        personalItems: [],
      },
    ]),
  );

  let sharedKop = 0;
  let personalKop = 0;
  let totalKop = 0;

  for (const item of items) {
    totalKop += item.lineTotalKop;
    if (item.mode === 'shared') {
      sharedKop += item.lineTotalKop;
      continue;
    }
    personalKop += item.lineTotalKop;

    const { ids, weights } = itemWeights(item, participants);
    const parts = allocate(item.lineTotalKop, weights);
    ids.forEach((id, index) => {
      const person = people.get(id);
      if (!person) return;
      const amount = parts[index];
      person.personalKop += amount;
      person.totalKop += amount;
      person.personalNames.push(item.name);
      person.personalItems.push({ name: item.name, amountKop: amount });
    });
  }

  const sharedParts = allocate(
    sharedKop,
    participants.map(() => 1),
  );
  participants.forEach((participant, index) => {
    const person = people.get(participant.id);
    if (!person) return;
    person.sharedKop = sharedParts[index];
    person.totalKop += sharedParts[index];
  });

  const ordered: PersonTotal[] = [];
  for (const participant of participants) {
    const person = people.get(participant.id);
    if (person) ordered.push(person);
  }

  // Tips follow what each person ordered, so a big order tips more.
  let tipKop = tipKopFor(totalKop, tipPercent);
  const subtotals = ordered.map((person) => Math.max(0, person.totalKop));
  if (tipKop > 0 && subtotals.some((value) => value > 0)) {
    const tipParts = allocate(tipKop, subtotals);
    ordered.forEach((person, index) => {
      person.tipKop = tipParts[index];
      person.totalKop += tipParts[index];
    });
  } else {
    tipKop = 0;
  }

  return {
    people: ordered,
    sharedKop,
    personalKop,
    subtotalKop: totalKop,
    tipPercent: tipKop > 0 ? tipPercent : 0,
    tipKop,
    totalKop: totalKop + tipKop,
  };
}

export function chatSummary(
  result: SplitResult,
  jarUrl: string | null,
  formatKopPlain: (kop: number) => string,
  settlement?: Settlement | null,
): string {
  const lines = [`ДілиЧек · ${formatKopPlain(result.totalKop)} ₴`];
  if (result.tipKop > 0) {
    lines.push(`Чайові ${formatPercent(result.tipPercent)}% — ${formatKopPlain(result.tipKop)} ₴`);
  }
  for (const person of result.people) {
    lines.push(`${person.name} — ${formatKopPlain(person.totalKop)} ₴`);
  }
  if (settlement) {
    lines.push(`Платник: ${settlement.payerName}`);
    for (const debt of settlement.debts) {
      lines.push(`${debt.fromName} → ${debt.toName} ${formatKopPlain(debt.amountKop)} ₴${debt.paid ? ' ✓' : ''}`);
    }
  }
  if (jarUrl?.trim()) lines.push(jarUrl.trim());
  return lines.join('\n');
}
