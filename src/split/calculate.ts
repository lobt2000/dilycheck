import type { Participant, PersonTotal, Settlement, SplitItem, SplitResult } from './types';

function allocate(totalKop: number, weights: number[]): number[] {
  const sum = weights.reduce((acc, weight) => acc + weight, 0);
  if (sum <= 0) {
    throw new Error('Немає часток для розподілу');
  }
  const floors = weights.map((weight) => Math.floor((totalKop * weight) / sum));
  let leftover = totalKop - floors.reduce((acc, value) => acc + value, 0);
  const result = [...floors];
  for (let index = 0; leftover > 0; index = (index + 1) % result.length) {
    result[index] += 1;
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

export function calculateSplit(participants: Participant[], items: SplitItem[]): SplitResult {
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

  return {
    people: ordered,
    sharedKop,
    personalKop,
    totalKop,
  };
}

export function chatSummary(
  people: PersonTotal[],
  totalKop: number,
  jarUrl: string | null,
  formatKopPlain: (kop: number) => string,
  settlement?: Settlement | null,
): string {
  const lines = [`ДілиЧек · ${formatKopPlain(totalKop)} ₴`];
  for (const person of people) {
    lines.push(`${person.name} — ${formatKopPlain(person.totalKop)} ₴`);
  }
  if (settlement) {
    lines.push(`${settlement.payerName} заплатив чек`);
    for (const debt of settlement.debts) {
      lines.push(`${debt.fromName} → ${debt.toName} ${formatKopPlain(debt.amountKop)} ₴`);
    }
  }
  if (jarUrl?.trim()) lines.push(jarUrl.trim());
  return lines.join('\n');
}
