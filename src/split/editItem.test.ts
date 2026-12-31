import assert from 'node:assert/strict';
import test from 'node:test';
import { applyItemEdit, itemEditFields, newItemFields } from './editItem';
import type { SplitItem } from './types';

const beer: SplitItem = {
  id: 'beer',
  name: 'Пиво',
  qty: 2,
  unitPriceKop: 7690,
  discountKop: 5400,
  lineTotalKop: 9980,
  mode: 'shared',
  splitMode: 'equal',
  shares: [],
};

test('edit fields show the item in the same format the user types', () => {
  assert.deepEqual(itemEditFields({ ...beer, qty: 1.5 }), {
    name: 'Пиво',
    qty: '1,5',
    price: '76,90',
    discount: '54,00',
  });
});

test('renaming keeps the line total from the receipt', () => {
  const next = applyItemEdit(beer, { ...itemEditFields(beer), name: '  Пиво світле ' });
  assert.equal(next.name, 'Пиво світле');
  assert.equal(next.lineTotalKop, 9980);
});

test('changing a number recomputes the line total', () => {
  const next = applyItemEdit(beer, { ...itemEditFields(beer), qty: '3', discount: '0' });
  assert.deepEqual(next, { name: 'Пиво', qty: 3, unitPriceKop: 7690, discountKop: 0, lineTotalKop: 23070 });
});

test('invalid input is rejected with a readable message', () => {
  assert.throws(() => applyItemEdit(beer, { ...itemEditFields(beer), name: ' ' }), /назву/);
  assert.throws(() => applyItemEdit(beer, { ...itemEditFields(beer), qty: '0' }), /кількість/i);
  assert.throws(() => applyItemEdit(beer, { ...itemEditFields(beer), discount: '500' }), /Знижка/);
});

test('validates an item typed by hand', () => {
  const typed = { name: ' Сет ', qty: '2', price: '100', discount: '' };
  assert.deepEqual(newItemFields(typed), { name: 'Сет', qty: 2, unitPriceKop: 10000, discountKop: 0 });
  assert.equal(newItemFields({ ...typed, qty: '1', price: '-70,80' }).unitPriceKop, -7080);
  assert.throws(() => newItemFields({ ...typed, discount: '200,01' }), /Знижка/);
  assert.throws(() => newItemFields({ ...typed, qty: '0' }), /кількість/);
});
