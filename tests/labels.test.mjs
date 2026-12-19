import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildLabelData, readLabelDataFile, SECOND_PASS_SIZE } from '../scripts/build-label-data.mjs';
import { auditDifferences, countMatches, splitLabels } from '../scripts/import-labels.mjs';

const read = (file) => readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8');
const cases = JSON.parse(read('cases.json'));
const split = JSON.parse(read('split.json'));
const labelData = buildLabelData(cases, split);

// Fake labels, made up here and never saved. "A" and "F" alternate by position.
const fake = (ids, mode = 'first') => ({
  format: 'coach-triage-eval-labels',
  version: 1,
  mode,
  labels: Object.fromEntries(ids.map((id, i) => [id, { label: i % 2 ? 'FINE' : 'ATTENTION', unsure: false, note: '' }])),
});
const allIds = cases.map((c) => c.id);

test('label-data.js is up to date with the cases', () => {
  assert.deepEqual(readLabelDataFile(read('label-data.js')), labelData);
});

test('label-data.js has no situation, set or label', () => {
  const text = read('label-data.js');
  for (const word of ['situation', 'practice', 'heldout', 'held-out', '"label"', 'ATTENTION', 'FINE']) {
    assert.equal(text.includes(word), false, `found ${word}`);
  }
});

test('the second pass is 15 different practice cases', () => {
  assert.equal(labelData.secondPass.length, SECOND_PASS_SIZE);
  assert.equal(new Set(labelData.secondPass).size, SECOND_PASS_SIZE);
  assert.ok(labelData.secondPass.every((id) => split.practice.includes(id)));
});

test('a complete first pass is split into practice and held-out', () => {
  const result = splitLabels(fake(allIds), cases, split);
  assert.equal(Object.keys(result.practice).length, 40);
  assert.equal(Object.keys(result.heldout).length, 20);
  assert.deepEqual(Object.keys(result.heldout), [...split.heldout].sort());
});

test('a missing case is refused', () => {
  assert.throws(() => splitLabels(fake(allIds.slice(1)), cases, split), /1 case\(s\) have no answer: case-001/);
});

test('a case with no answer is refused', () => {
  const file = fake(allIds);
  file.labels['case-002'].label = null;
  assert.throws(() => splitLabels(file, cases, split), /case-002/);
});

test('an unknown case is refused', () => {
  const file = fake(allIds);
  file.labels['case-999'] = { label: 'FINE' };
  assert.throws(() => splitLabels(file, cases, split), /should not be in this file: case-999/);
});

test('an unknown label is refused, and the error does not repeat it', () => {
  const file = fake(allIds);
  file.labels['case-003'].label = 'MAYBE';
  assert.throws(() => splitLabels(file, cases, split), (error) => /case-003/.test(error.message) && !/MAYBE/.test(error.message));
});

test('no error message ever contains a label', () => {
  const file = fake(allIds.slice(5));
  file.labels['case-999'] = { label: 'ATTENTION' };
  assert.throws(() => splitLabels(file, cases, split), (error) => !/ATTENTION|FINE/.test(error.message));
});

test('a file from somewhere else is refused', () => {
  assert.throws(() => splitLabels({ labels: {} }, cases, split), /not a labels file/);
});

test('the second pass accepts only its 15 cases', () => {
  const result = splitLabels(fake(labelData.secondPass, 'second'), cases, split);
  assert.equal(Object.keys(result.secondPass).length, 15);
  const heldoutCase = split.heldout[0];
  assert.throws(() => splitLabels(fake([...labelData.secondPass, heldoutCase], 'second'), cases, split), /should not be in this file/);
});

test('matches between the passes are counted', () => {
  const practice = { 'case-001': { label: 'FINE' }, 'case-002': { label: 'ATTENTION' } };
  const second = { 'case-001': { label: 'FINE' }, 'case-002': { label: 'FINE' } };
  assert.deepEqual(countMatches(second, practice), { matched: 1, total: 2 });
});

test('a guide audit must cover all 60 cases', () => {
  const result = splitLabels(fake(allIds, 'audit'), cases, split);
  assert.equal(result.mode, 'audit');
  assert.equal(Object.keys(result.audit).length, 60);
  assert.throws(() => splitLabels(fake(allIds.slice(1), 'audit'), cases, split), /case-001/);
});

test('audit differences list only changed cases', () => {
  const first = { 'case-001': { label: 'FINE' }, 'case-002': { label: 'ATTENTION' }, 'case-003': { label: 'FINE' } };
  const audit = {
    'case-003': { label: 'ATTENTION', note: 'Q3' },
    'case-001': { label: 'FINE', note: '' },
    'case-002': { label: 'FINE', note: '' },
  };
  assert.deepEqual(auditDifferences(audit, first), [
    { caseId: 'case-002', first: 'ATTENTION', audit: 'FINE', note: '' },
    { caseId: 'case-003', first: 'FINE', audit: 'ATTENTION', note: 'Q3' },
  ]);
});
