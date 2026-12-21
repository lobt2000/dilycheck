import assert from 'node:assert/strict';
import test from 'node:test';
import { formatKop, formatKopPlain, parseMoneyToKop } from './money';

test('parses decimal comma and point', () => {
  assert.equal(parseMoneyToKop('49,90'), 4990);
  assert.equal(parseMoneyToKop('1594.78'), 159478);
  assert.equal(parseMoneyToKop(' 8,90 '), 890);
});

test('rejects empty or invalid money', () => {
  assert.throws(() => parseMoneyToKop(''));
  assert.throws(() => parseMoneyToKop('abc'));
});

test('formats hryvnia with grouping', () => {
  assert.equal(formatKop(159478), '1 594,78 ₴');
  assert.equal(formatKopPlain(23238), '232,38');
});
