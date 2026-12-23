import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateSplit, itemShareAmounts } from './calculate';
import { exampleItems, exampleParticipants } from './exampleReceipt';

test('example receipt matches the chat split', () => {
  const result = calculateSplit(exampleParticipants, exampleItems);
  const byName = Object.fromEntries(result.people.map((person) => [person.name, person.totalKop]));

  assert.equal(result.sharedKop, 139428);
  assert.equal(byName['Наталя'], 28628);
  assert.equal(byName['Богдан'], 28228);
  assert.equal(byName['Юра'], 29118);
  assert.equal(byName['Йура'], 27028);
  assert.equal(byName['Ігор'], 23238);
  assert.equal(byName['Христина'], 23238);
  assert.equal(result.totalKop, 159478);
  assert.equal(
    result.people.reduce((sum, person) => sum + person.totalKop, 0),
    159478,
  );

  const natalia = result.people.find((person) => person.name === 'Наталя');
  const yura = result.people.find((person) => person.name === 'Юра');
  const ihor = result.people.find((person) => person.name === 'Ігор');
  assert.equal(natalia?.personalItems[0]?.amountKop, 5390);
  assert.deepEqual(
    yura?.personalItems.map((item) => item.amountKop),
    [4990, 890],
  );
  assert.equal(ihor?.personalItems.length, 0);
});

test('quantity split charges one beer each', () => {
  const result = calculateSplit(
    [
      { id: '1', name: 'Юра' },
      { id: '2', name: 'Богдан' },
    ],
    [
      {
        id: 'beer',
        name: 'Пиво',
        qty: 2,
        unitPriceKop: 7690,
        discountKop: 5400,
        lineTotalKop: 9980,
        mode: 'selected',
        splitMode: 'quantity',
        shares: [
          { participantId: '1', qty: 1, weight: 1 },
          { participantId: '2', qty: 1, weight: 1 },
        ],
      },
    ],
  );

  assert.equal(result.people[0].totalKop, 4990);
  assert.equal(result.people[1].totalKop, 4990);
});

test('rounding leftovers never go to a person with zero quantity', () => {
  const result = calculateSplit(
    [
      { id: '1', name: 'Оля' },
      { id: '2', name: 'Ігор' },
      { id: '3', name: 'Юра' },
    ],
    [
      {
        id: 'beer',
        name: 'Пиво',
        qty: 2,
        unitPriceKop: 101,
        discountKop: 0,
        lineTotalKop: 101,
        mode: 'selected',
        splitMode: 'quantity',
        shares: [
          { participantId: '1', qty: 0, weight: 1 },
          { participantId: '2', qty: 1, weight: 1 },
          { participantId: '3', qty: 1, weight: 1 },
        ],
      },
    ],
  );

  assert.deepEqual(
    result.people.map((person) => person.totalKop),
    [0, 51, 50],
  );
});

test('rounding leftovers follow the largest remainder', () => {
  const result = calculateSplit(
    [
      { id: '1', name: 'Оля' },
      { id: '2', name: 'Ігор' },
    ],
    [
      {
        id: 'pizza',
        name: 'Піца',
        qty: 1,
        unitPriceKop: 100,
        discountKop: 0,
        lineTotalKop: 100,
        mode: 'selected',
        splitMode: 'weight',
        shares: [
          { participantId: '1', qty: 1, weight: 1 },
          { participantId: '2', qty: 1, weight: 2 },
        ],
      },
    ],
  );

  assert.deepEqual(
    result.people.map((person) => person.totalKop),
    [33, 67],
  );
});

test('item share amounts preview one item for the item sheet', () => {
  const amounts = itemShareAmounts(
    {
      id: 'pizza',
      name: 'Піца',
      qty: 1,
      unitPriceKop: 100,
      discountKop: 0,
      lineTotalKop: 100,
      mode: 'shared',
      splitMode: 'equal',
      shares: [],
    },
    [
      { id: '1', name: 'Оля' },
      { id: '2', name: 'Ігор' },
      { id: '3', name: 'Юра' },
    ],
  );

  assert.deepEqual([...amounts.entries()], [
    ['1', 34],
    ['2', 33],
    ['3', 33],
  ]);
});
