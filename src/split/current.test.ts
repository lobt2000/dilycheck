import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isLeftoverDemo,
  isRealCurrentSplit,
} from './current';
import { EXAMPLE_RECEIPT_ID } from './exampleReceipt';

const leftover = {
  source: 'example',
  receiptId: EXAMPLE_RECEIPT_ID,
  itemCount: 26,
};

const imported = {
  source: 'qr',
  receiptId: 'ABC123',
  itemCount: 4,
};

test('empty database has no real current split', () => {
  assert.equal(isRealCurrentSplit(null), false);
});

test('the auto-seeded example is recognised as a leftover demo', () => {
  assert.equal(isLeftoverDemo(leftover), true);
});

test('imported receipt is a real current split', () => {
  assert.equal(isLeftoverDemo(imported), false);
  assert.equal(isRealCurrentSplit(imported), true);
});

test('a loaded example is a real current split', () => {
  assert.equal(isRealCurrentSplit(leftover), true);
});

test('empty leftover row with no items is not current', () => {
  assert.equal(
    isRealCurrentSplit({ source: 'manual', receiptId: null, itemCount: 0 }),
    false,
  );
});
