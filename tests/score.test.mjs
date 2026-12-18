import assert from 'node:assert/strict';
import { test } from 'node:test';
import { quoteIsGood, scoreRun } from '../scripts/score.mjs';

// Made-up cases and labels with known totals. Nothing here comes from the real data.
const cases = [
  { id: 'c1', messages: [{ from: 'coach', text: 'How was the week?' }, { from: 'client', text: 'Knee  is SORE again' }] },
  { id: 'c2', messages: [{ from: 'client', text: 'All good thanks' }] },
  { id: 'c3', messages: [{ from: 'client', text: 'Busy busy' }] },
  { id: 'c4', messages: [{ from: 'client', text: 'Back on monday' }] },
];
const labels = { c1: { label: 'ATTENTION' }, c2: { label: 'FINE' }, c3: { label: 'ATTENTION' }, c4: { label: 'FINE' } };
const answer = (caseId, label, quote = null) => ({ caseId, label, quote });
const allRight = () => [answer('c1', 'ATTENTION'), answer('c2', 'FINE'), answer('c3', 'ATTENTION'), answer('c4', 'FINE')];

test('all correct', () => {
  const s = scoreRun(allRight(), labels, cases);
  assert.deepEqual([s.misses.count, s.misses.of], [0, 2]);
  assert.deepEqual([s.falseAlarms.count, s.falseAlarms.of], [0, 2]);
  assert.deepEqual([s.correct.count, s.correct.of], [4, 4]);
  assert.equal(s.invalid.count, 0);
});

test('all wrong', () => {
  const s = scoreRun([answer('c1', 'FINE'), answer('c2', 'ATTENTION'), answer('c3', 'FINE'), answer('c4', 'ATTENTION')], labels, cases);
  assert.deepEqual([s.misses.count, s.falseAlarms.count, s.correct.count], [2, 2, 0]);
});

test('one miss', () => {
  const run = allRight();
  run[0].label = 'FINE';
  const s = scoreRun(run, labels, cases);
  assert.equal(s.misses.count, 1);
  assert.deepEqual(s.misses.cases, ['c1']);
  assert.equal(s.falseAlarms.count, 0);
  assert.equal(s.correct.count, 3);
});

test('one false alarm', () => {
  const run = allRight();
  run[1].label = 'ATTENTION';
  const s = scoreRun(run, labels, cases);
  assert.equal(s.falseAlarms.count, 1);
  assert.deepEqual(s.falseAlarms.cases, ['c2']);
  assert.equal(s.misses.count, 0);
  assert.equal(s.correct.count, 3);
});

test('an invalid answer on an ATTENTION case is a miss and wrong', () => {
  const run = allRight();
  run[2].label = 'INVALID';
  const s = scoreRun(run, labels, cases);
  assert.equal(s.invalid.count, 1);
  assert.equal(s.misses.count, 1);
  assert.equal(s.correct.count, 3);
});

test('an invalid answer on a FINE case is wrong but not a false alarm', () => {
  const run = allRight();
  run[3].label = 'INVALID';
  const s = scoreRun(run, labels, cases);
  assert.equal(s.invalid.count, 1);
  assert.equal(s.falseAlarms.count, 0);
  assert.equal(s.correct.count, 3);
});

test('a bad quote is counted, a good one is not', () => {
  const run = allRight();
  run[0].quote = 'knee is sore';       // good: only case and spaces differ
  run[1].quote = 'All good, thanks';   // bad: a comma was added
  const s = scoreRun(run, labels, cases);
  assert.deepEqual([s.badQuotes.count, s.badQuotes.of], [1, 2]);
  assert.deepEqual(s.badQuotes.cases, ['c2']);
});

test('quoting the coach is a bad quote', () => {
  assert.equal(quoteIsGood('How was the week?', cases[0]), false);
});

test('a null quote is fine and not counted', () => {
  const s = scoreRun(allRight(), labels, cases);
  assert.deepEqual([s.badQuotes.count, s.badQuotes.of], [0, 0]);
});

test('a missing label throws an error', () => {
  const { c3, ...partial } = labels;
  assert.throws(() => scoreRun(allRight(), partial, cases), /No label for c3/);
});

test('a missing answer throws an error', () => {
  assert.throws(() => scoreRun(allRight().slice(1), labels, cases), /no answer for c1/);
});
