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

test('subtracts the discount from a line total copied off the receipt', () => {
  const receipt = parseCsv(
    'name,qty,line_total,discount\nOsama набір,6,6.00,0.00\nБрендований пакет,1,6.00,0.00\nСет FUSION,1,618.00,30.90\nСет ХОКІ,1,798.00,39.90\n',
  );
  assert.deepEqual(
    receipt.items.map((item) => [item.unitPriceKop, item.discountKop, item.lineTotalKop]),
    [
      [100, 0, 600],
      [600, 0, 600],
      [61800, 3090, 58710],
      [79800, 3990, 75810],
    ],
  );
  assert.equal(receipt.totalKop, 135720);
});

test('keeps a line total that the unit price shows is already paid', () => {
  const head = 'name,qty,unit_price,line_total,discount\n';
  assert.equal(parseCsv(`${head}Пиво,2,76.90,99.80,54.00\n`).totalKop, 9980);
  assert.equal(parseCsv(`${head}Пиво,2,76.90,153.80,54.00\n`).totalKop, 9980);
});

test('rejects a discount bigger than the line', () => {
  assert.throws(() => parseCsv('name,line_total,discount\nСік,10.00,20.00\n'), /рядк/i);
});

test('rejects a decimal comma that splits a price in two in a comma file', () => {
  assert.throws(() => parseCsv('name,qty,line_total\nСік,1,53,90\n'), /рядку: 2.*крапкою з комою/);
  assert.equal(parseCsv('name,qty,line_total\nСік,1,"53,90",\n').totalKop, 5390);
});

test('accepts a discount as its own negative row, but not a zero quantity or a negative discount', () => {
  assert.equal(parseCsv('name,line_total\nСет,100.00\nЗнижка,-30.00\n').totalKop, 7000);
  assert.throws(() => parseCsv('name,qty,line_total\nСет,0,100.00\n'), /рядк/i);
  assert.throws(() => parseCsv('name,line_total,discount\nСет,100.00,-5.00\n'), /рядк/i);
});

test('shows the discount hidden between unit price and line total', () => {
  const [item] = parseCsv('name,qty,unit_price,line_total\nПиво,2,76.90,99.80\n').items;
  assert.equal(item.lineTotalKop, 9980);
  assert.equal(item.discountKop, 5400);
});
