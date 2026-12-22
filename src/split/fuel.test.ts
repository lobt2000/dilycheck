import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateFuelTrip, formatLiters, fuelReceipt } from './fuel';

test('calculates the example trip', () => {
  const trip = calculateFuelTrip('180', '8', '80,90');
  assert.ok(trip);
  assert.equal(trip.liters, 14.4);
  assert.equal(trip.pricePerLiterKop, 8090);
  assert.equal(trip.costKop, 116496);
});

test('rounds the trip cost to the nearest kopiyka', () => {
  const trip = calculateFuelTrip('1', '3', '33.33');
  assert.ok(trip);
  assert.equal(trip.liters, 0.03);
  assert.equal(trip.costKop, 100);
});

test('accepts comma and point decimals', () => {
  const comma = calculateFuelTrip('180,5', '7,5', '80,90');
  const point = calculateFuelTrip('180.5', '7.5', '80.90');
  assert.ok(comma);
  assert.ok(point);
  assert.equal(comma.liters, point.liters);
  assert.equal(comma.costKop, point.costKop);
});

test('rejects empty, zero, negative, and invalid values', () => {
  assert.equal(calculateFuelTrip('', '8', '80.90'), null);
  assert.equal(calculateFuelTrip('180', '0', '80.90'), null);
  assert.equal(calculateFuelTrip('-10', '8', '80.90'), null);
  assert.equal(calculateFuelTrip('180', '8', 'abc'), null);
  assert.equal(calculateFuelTrip('180', '8', '80.901'), null);
});

test('rejects a trip whose rounded cost is 0 kop', () => {
  assert.equal(calculateFuelTrip('0.001', '0.001', '0.01'), null);
});

test('formats liters with up to 3 decimals and a comma', () => {
  assert.equal(formatLiters(14.4), '14,4');
  assert.equal(formatLiters(14), '14');
  assert.equal(formatLiters(1.2345), '1,235');
});

test('builds a one-line fuel receipt', () => {
  const trip = calculateFuelTrip('180', '8', '80.90');
  assert.ok(trip);
  assert.deepEqual(fuelReceipt(trip), {
    receiptId: null,
    boughtAt: null,
    totalKop: 116496,
    warning: null,
    items: [
      {
        name: 'Пальне',
        qty: 14.4,
        unitPriceKop: 8090,
        discountKop: 0,
        lineTotalKop: 116496,
      },
    ],
  });
});
