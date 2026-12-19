import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyCorrections, checkCorrections } from '../scripts/lib/corrections.mjs';

// Made-up case IDs and labels. Nothing here comes from the real data.
const ids = ['x1', 'x2', 'x3'];
const labels = { x1: { label: 'FINE', note: '' }, x2: { label: 'ATTENTION', note: '' } };
const ok = { x1: { from: 'FINE', to: 'ATTENTION', reason: 'Guide Q3', decided: '2026-12-19' } };

test('a correction changes only its own case, on a copy', () => {
  const out = applyCorrections(labels, ok);
  assert.equal(out.x1.label, 'ATTENTION');
  assert.equal(out.x2.label, 'ATTENTION');
  assert.equal(labels.x1.label, 'FINE');
});

test('a correction for a case in the other set is skipped', () => {
  const out = applyCorrections(labels, { x3: { from: 'FINE', to: 'ATTENTION', reason: 'r', decided: '2026-12-19' } });
  assert.deepEqual(out, labels);
});

test('a stale correction is refused', () => {
  assert.throws(() => applyCorrections(labels, { x2: { from: 'FINE', to: 'ATTENTION', reason: 'r', decided: '2026-12-19' } }), /x2/);
});

test('every correction needs a known case, two different labels, a reason and a date', () => {
  checkCorrections(ok, ids);
  assert.throws(() => checkCorrections({ zz: ok.x1 }, ids), /zz: no such case/);
  assert.throws(() => checkCorrections({ x1: { ...ok.x1, to: 'MAYBE' } }, ids), /x1/);
  assert.throws(() => checkCorrections({ x1: { ...ok.x1, to: 'FINE' } }, ids), /same/);
  assert.throws(() => checkCorrections({ x1: { ...ok.x1, reason: ' ' } }, ids), /no reason/);
  assert.throws(() => checkCorrections({ x1: { ...ok.x1, decided: 'today' } }, ids), /date/);
});
