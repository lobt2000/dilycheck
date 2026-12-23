import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateSplit, chatSummary, tipKopFor } from './calculate';
import { formatKopPlain } from './money';
import { settleSplit } from './settle';
import type { SplitItem } from './types';

const people = [
  { id: 'a', name: 'Оля' },
  { id: 'b', name: 'Ігор' },
];

const items: SplitItem[] = [
  {
    id: 'shared',
    name: 'Салат',
    qty: 1,
    unitPriceKop: 10000,
    discountKop: 0,
    lineTotalKop: 10000,
    mode: 'shared',
    splitMode: 'equal',
    shares: [],
  },
  {
    id: 'steak',
    name: 'Стейк',
    qty: 1,
    unitPriceKop: 20000,
    discountKop: 0,
    lineTotalKop: 20000,
    mode: 'selected',
    splitMode: 'equal',
    shares: [{ participantId: 'b', qty: 1, weight: 1 }],
  },
];

test('tip amount rounds to a kopeck and ignores zero or negative input', () => {
  assert.equal(tipKopFor(30000, 10), 3000);
  assert.equal(tipKopFor(999, 12.5), 125);
  assert.equal(tipKopFor(30000, 0), 0);
  assert.equal(tipKopFor(30000, -5), 0);
  assert.equal(tipKopFor(0, 10), 0);
});

test('tips are spread in proportion to what each person ordered', () => {
  const result = calculateSplit(people, items, 10);
  assert.equal(result.subtotalKop, 30000);
  assert.equal(result.tipKop, 3000);
  assert.equal(result.totalKop, 33000);
  assert.deepEqual(
    result.people.map((person) => [person.tipKop, person.totalKop]),
    [
      [500, 5500],
      [2500, 27500],
    ],
  );
  assert.equal(
    result.people.reduce((sum, person) => sum + person.totalKop, 0),
    result.totalKop,
  );
});

test('no tip keeps totals equal to the items', () => {
  const result = calculateSplit(people, items);
  assert.equal(result.tipKop, 0);
  assert.equal(result.totalKop, 30000);
  assert.deepEqual(
    result.people.map((person) => person.tipKop),
    [0, 0],
  );
});

test('paid debts stay listed but leave the remaining amount', () => {
  const result = calculateSplit(people, items);
  const settlement = settleSplit(result, 'a', ['b']);
  assert.ok(settlement);
  assert.deepEqual(
    settlement.debts.map((debt) => [debt.fromName, debt.amountKop, debt.paid]),
    [['Ігор', 25000, true]],
  );
  assert.equal(settlement.debtKop, 25000);
  assert.equal(settlement.remainingKop, 0);
});

test('chat text names the payer neutrally and marks tips and paid debts', () => {
  const result = calculateSplit(people, items, 10);
  const text = chatSummary(result, null, formatKopPlain, settleSplit(result, 'a', ['b']));
  assert.match(text, /Платник: Оля/);
  assert.match(text, /Чайові 10% — 30,00 ₴/);
  assert.match(text, /Ігор → Оля 275,00 ₴ ✓/);
});
