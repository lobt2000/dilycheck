import assert from 'node:assert/strict';
import test from 'node:test';
import { exampleParticipants } from './exampleReceipt';
import {
  groupSetupForNewSplit,
  isSeededExampleGroup,
  namesForNewSplit,
  uniquePersonNames,
  usablePreviousNames,
} from './group';

test('a new split keeps only the people the user chose', () => {
  assert.deepEqual(namesForNewSplit([]), []);
  assert.deepEqual(namesForNewSplit(['Оля', 'Ігор']), ['Оля', 'Ігор']);
});

test('the demo names are a seeded example group', () => {
  assert.equal(
    isSeededExampleGroup(exampleParticipants.map((person) => person.name)),
    true,
  );
  assert.equal(isSeededExampleGroup(['Оля', 'Ігор']), false);
  assert.equal(isSeededExampleGroup([]), false);
});

test('first receipt asks the user to write participants', () => {
  assert.deepEqual(groupSetupForNewSplit([]), { kind: 'create' });
});

test('a later receipt asks whether to reuse the previous group', () => {
  assert.deepEqual(groupSetupForNewSplit(['Оля', 'Ігор']), {
    kind: 'choose',
    previousNames: ['Оля', 'Ігор'],
  });
});

test('participant names are trimmed and duplicates are dropped', () => {
  assert.deepEqual(uniquePersonNames(['  Оля ', '', 'Ігор', 'Оля', '  ']), ['Оля', 'Ігор']);
});

test('demo people are not offered as a previous real group', () => {
  assert.deepEqual(
    usablePreviousNames(
      'qr',
      exampleParticipants.map((person) => person.name),
    ),
    [],
  );
  assert.deepEqual(usablePreviousNames('example', ['Оля', 'Ігор']), []);
  assert.deepEqual(usablePreviousNames('qr', ['Оля', 'Ігор']), ['Оля', 'Ігор']);
});
