import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isLeftoverDemo,
  isRealCurrentSplit,
  shouldClearLeftoverDemo,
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
  assert.equal(shouldClearLeftoverDemo(false, null), false);
});

test('leftover auto-seeded example is cleared only before home_ready', () => {
  assert.equal(isLeftoverDemo(leftover), true);
  assert.equal(shouldClearLeftoverDemo(false, leftover), true);
  assert.equal(shouldClearLeftoverDemo(true, leftover), false);
});

test('imported receipt is a real current split', () => {
  assert.equal(isLeftoverDemo(imported), false);
  assert.equal(shouldClearLeftoverDemo(false, imported), false);
  assert.equal(isRealCurrentSplit(imported), true);
});

test('loaded example after home_ready stays current', () => {
  assert.equal(shouldClearLeftoverDemo(true, leftover), false);
  assert.equal(isRealCurrentSplit(leftover), true);
});

test('empty leftover row with no items is not current', () => {
  assert.equal(
    isRealCurrentSplit({ source: 'manual', receiptId: null, itemCount: 0 }),
    false,
  );
});
