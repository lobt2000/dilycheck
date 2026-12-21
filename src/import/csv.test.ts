import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCsv } from './csv';

test('parses comma CSV with decimal point', () => {
  const receipt = parseCsv('name,qty,unit_price,discount\nПиво,2,76.90,54.00\n');
  assert.equal(receipt.items.length, 1);
  assert.equal(receipt.items[0].name, 'Пиво');
  assert.equal(receipt.items[0].qty, 2);
  assert.equal(receipt.items[0].unitPriceKop, 7690);
  assert.equal(receipt.items[0].discountKop, 5400);
  assert.equal(receipt.items[0].lineTotalKop, 9980);
});

test('parses semicolon CSV with decimal comma', () => {
  const receipt = parseCsv('name;qty;line_total\nСік;1;53,90\n');
  assert.equal(receipt.items[0].lineTotalKop, 5390);
  assert.equal(receipt.items[0].unitPriceKop, 5390);
});

test('rejects rows without a name or price', () => {
  assert.throws(() => parseCsv('name,qty,unit_price\n,1,10.00\n'), /рядк/i);
});
