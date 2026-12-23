import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateSplit, chatSummary } from './calculate';
import { exampleItems, exampleParticipants } from './exampleReceipt';
import { formatKopPlain } from './money';
import { settleSplit } from './settle';
import type { SplitResult } from './types';

test('example receipt with Ігор as payer omits the payer and sums debts', () => {
  const result = calculateSplit(exampleParticipants, exampleItems);
  const settlement = settleSplit(result, 'ihor');

  assert.ok(settlement);
  assert.equal(settlement.payerName, 'Ігор');
  assert.equal(settlement.debts.length, 5);
  assert.equal(
    settlement.debts.some((debt) => debt.fromId === 'ihor'),
    false,
  );
  assert.deepEqual(
    settlement.debts.map((debt) => [debt.fromName, debt.amountKop]),
    [
      ['Наталя', 28628],
      ['Богдан', 28228],
      ['Юра', 29118],
      ['Йура', 27028],
      ['Христина', 23238],
    ],
  );
  assert.equal(settlement.debtKop, 136240);
  assert.equal(settlement.debtKop + 23238, 159478);
});

test('chat text with a payer keeps totals and adds debt lines', () => {
  const result = calculateSplit(exampleParticipants, exampleItems);
  const settlement = settleSplit(result, 'ihor');
  const text = chatSummary(result, null, formatKopPlain, settlement);

  assert.match(text, /Платник: Ігор/);
  assert.match(text, /Наталя → Ігор 286,28 ₴/);
  assert.match(text, /Наталя — 286,28 ₴/);
});

test('no payer leaves chat text unchanged', () => {
  const result = calculateSplit(exampleParticipants, exampleItems);
  const before = chatSummary(result, 'https://send.monobank.ua/jar/example', formatKopPlain);
  const after = chatSummary(
    result,
    'https://send.monobank.ua/jar/example',
    formatKopPlain,
    settleSplit(result, null),
  );

  assert.equal(settleSplit(result, null), null);
  assert.equal(after, before);
  assert.equal(after.includes('Платник'), false);
});

test('a zero total is omitted from debts', () => {
  const result: SplitResult = {
    people: [
      {
        id: 'a',
        name: 'Аня',
        sharedKop: 0,
        personalKop: 0,
        tipKop: 0,
        totalKop: 0,
        personalNames: [],
        personalItems: [],
      },
      {
        id: 'b',
        name: 'Богдан',
        sharedKop: 100,
        personalKop: 0,
        tipKop: 0,
        totalKop: 100,
        personalNames: [],
        personalItems: [],
      },
    ],
    sharedKop: 100,
    personalKop: 0,
    subtotalKop: 100,
    tipPercent: 0,
    tipKop: 0,
    totalKop: 100,
  };

  const settlement = settleSplit(result, 'b');
  assert.ok(settlement);
  assert.deepEqual(settlement.debts, []);
  assert.equal(settlement.debtKop, 0);
});

test('unknown payer id returns no settlement', () => {
  const result = calculateSplit(exampleParticipants, exampleItems);
  assert.equal(settleSplit(result, 'missing'), null);
});
