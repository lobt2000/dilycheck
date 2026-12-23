import assert from 'node:assert/strict';
import test from 'node:test';
import { settleTrip } from './trip';

test('debts across receipts net out into the fewest transfers', () => {
  const trip = settleTrip([
    {
      payerName: 'Оля',
      debts: [
        { fromName: 'Ігор', amountKop: 10000, paid: false },
        { fromName: 'Юра', amountKop: 10000, paid: false },
      ],
    },
    {
      payerName: 'Ігор',
      debts: [
        { fromName: 'Оля', amountKop: 3000, paid: false },
        { fromName: 'Юра', amountKop: 3000, paid: false },
      ],
    },
  ]);

  assert.deepEqual(trip.transfers, [
    { fromName: 'Юра', toName: 'Оля', amountKop: 13000 },
    { fromName: 'Ігор', toName: 'Оля', amountKop: 4000 },
  ]);
  assert.deepEqual(Object.fromEntries(trip.balances), { Оля: 17000, Ігор: -4000, Юра: -13000 });
});

test('paid debts are already settled and opposite debts cancel out', () => {
  const trip = settleTrip([
    { payerName: 'Оля', debts: [{ fromName: 'Ігор', amountKop: 5000, paid: false }] },
    { payerName: 'Ігор', debts: [{ fromName: 'Оля', amountKop: 5000, paid: false }] },
    { payerName: 'Юра', debts: [{ fromName: 'Оля', amountKop: 7000, paid: true }] },
  ]);
  assert.deepEqual(trip.transfers, []);
});

test('names match across receipts regardless of case and spaces', () => {
  const trip = settleTrip([
    { payerName: 'Оля', debts: [{ fromName: 'ігор ', amountKop: 100, paid: false }] },
    { payerName: 'Ігор', debts: [{ fromName: 'оля', amountKop: 40, paid: false }] },
  ]);
  assert.deepEqual(trip.transfers, [{ fromName: 'Ігор', toName: 'Оля', amountKop: 60 }]);
});
