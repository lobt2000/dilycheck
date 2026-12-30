import assert from 'node:assert/strict';
import test from 'node:test';
import { splitTitle } from './labels';
import { hasReceipt, joinReceiptIds, joinWarnings, receiptIdList } from './receiptIds';

test('joining receipts keeps every number once', () => {
  const two = joinReceiptIds('A1', 'B2');
  assert.deepEqual(receiptIdList(two), ['A1', 'B2']);
  assert.deepEqual(receiptIdList(joinReceiptIds(two, 'C3')), ['A1', 'B2', 'C3']);
  assert.equal(joinReceiptIds(two, 'B2'), two);
});

test('receipts without a number do not change the stored numbers', () => {
  assert.equal(joinReceiptIds('A1', null), 'A1');
  assert.equal(joinReceiptIds(null, 'B2'), 'B2');
  assert.equal(joinReceiptIds(null, null), null);
});

test('a receipt already in a combined split is recognised', () => {
  assert.equal(hasReceipt('A1, B2', 'B2'), true);
  assert.equal(hasReceipt('A1, B2', 'B'), false);
  assert.equal(hasReceipt(null, null), false);
  assert.equal(hasReceipt('A1', null), false);
});

test('warnings of both receipts are kept', () => {
  assert.equal(joinWarnings(null, null), null);
  assert.equal(joinWarnings('x', null), 'x');
  assert.equal(joinWarnings('x', 'y'), 'x\ny');
  assert.equal(joinWarnings('x', 'x'), 'x');
});

test('the title shows how many more receipts were combined', () => {
  assert.equal(splitTitle({ receiptId: 'A1', title: null }), 'Чек #A1');
  assert.equal(splitTitle({ receiptId: 'A1, B2, C3', title: null }), 'Чек #A1 +2');
  assert.equal(splitTitle({ receiptId: null, title: 'Приклад' }), 'Приклад');
});
