import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

// The results page must show exactly what the saved score files say.
const root = new URL('../', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const context = { window: {} };
vm.runInNewContext(readFileSync(new URL('data/page-data.js', root), 'utf8'), context);
const page = context.window.PAGE_DATA;

test('every run on the page matches its saved score', () => {
  const saved = { ...read('results/scores.practice.json'), ...read('results/scores.heldout.json') };
  assert.equal(page.runs.length, Object.keys(saved).length);
  for (const run of page.runs) {
    const s = saved[`${run.prompt}-${run.set}-run${run.run}`];
    assert.ok(s, `no saved score for ${run.prompt}-${run.set}-run${run.run}`);
    for (const key of ['misses', 'falseAlarms', 'correct', 'invalid', 'badQuotes']) {
      assert.deepEqual([run.score[key].count, run.score[key].of], [s[key].count, s[key].of], `${key} for ${run.prompt}-${run.set}-run${run.run}`);
    }
  }
});

test('every case and every answer is on the page', () => {
  assert.equal(page.cases.length, 60);
  for (const c of page.cases) {
    const expected = page.runs.filter((r) => r.set === c.set).length;
    assert.equal(c.answers.length, expected, c.id);
  }
});

test('the page data holds no raw API replies', () => {
  const text = readFileSync(new URL('data/page-data.js', root), 'utf8');
  assert.ok(!text.includes('"usage"'));
  assert.ok(!text.includes('"attempts"'));
});

test('corrected scores on the page match the saved corrected score files', () => {
  const hasCorrections = existsSync(new URL('data/label-corrections.json', root));
  if (!hasCorrections) {
    assert.equal(page.corrected, null);
    return;
  }
  const saved = { ...read('results/scores.practice.corrected.json'), ...read('results/scores.heldout.corrected.json') };
  assert.equal(page.corrected.runs.length, Object.keys(saved).length);
  for (const run of page.corrected.runs) {
    const s = saved[`${run.prompt}-${run.set}-run${run.run}`];
    assert.ok(s, `no corrected score for ${run.prompt}-${run.set}-run${run.run}`);
    for (const key of ['misses', 'falseAlarms', 'correct']) {
      assert.deepEqual([run.score[key].count, run.score[key].of], [s[key].count, s[key].of], `${key} for ${run.prompt}-${run.set}-run${run.run}`);
    }
  }
});
