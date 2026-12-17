import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { makeSplit } from '../scripts/make-split.mjs';
import { validateCases, validateSplit } from '../scripts/validate-cases.mjs';

const read = (file) => JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8'));
const cases = read('cases.json');
const split = read('split.json');

// Breaks a copy of the real cases and checks that the right problem is reported.
function reports(expected, breakIt) {
  const copy = structuredClone(cases);
  breakIt(copy);
  const problems = validateCases(copy);
  assert.ok(problems.some((p) => expected.test(p)), `expected ${expected}, got: ${problems.join('; ') || 'nothing'}`);
}

test('the real cases and split are valid', () => {
  assert.deepEqual(validateCases(cases), []);
  assert.deepEqual(validateSplit(cases, split), []);
  assert.equal(split.practice.length, 40);
  assert.equal(split.heldout.length, 20);
});

test('reports a missing case', () => reports(/has 5 cases/, (c) => c.pop()));
test('reports a repeated id', () => reports(/id is used more than once/, (c) => { c[1].id = c[0].id; }));
test('reports messages out of order', () => reports(/out of order/, (c) => c[0].messages.reverse()));
test('reports a label on a case', () => reports(/unexpected field "label"/, (c) => { c[0].label = 'x'; }));
test('reports a note on a message', () => reports(/unexpected field "note"/, (c) => { c[0].messages[0].note = 'x'; }));
test('reports an unknown situation', () => reports(/unknown situation/, (c) => { c[0].situation = 'x'; }));
test('reports too few messages', () => reports(/3 to 8 messages/, (c) => c[0].messages.splice(2)));
test('reports a wrong number of quiet days', () => reports(/daysSinceLastCheckIn/, (c) => { c[0].daysSinceLastCheckIn += 1; }));
test('reports a phone number', () => reports(/phone number/, (c) => { c[0].messages[0].text = 'call 000 000 0000'; }));

test('reports a split that was changed by hand', () => {
  const changed = structuredClone(split);
  changed.practice.push(changed.heldout.pop());
  assert.equal(validateSplit(cases, changed).length, 1);
});

test('the same seed gives the same split, another seed does not', () => {
  assert.deepEqual(makeSplit(cases, split.seed), split);
  assert.notDeepEqual(makeSplit(cases, split.seed + 1).heldout, split.heldout);
});
