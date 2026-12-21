import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateSplit } from './calculate';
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
