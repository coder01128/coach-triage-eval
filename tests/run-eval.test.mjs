import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { caseText } from '../scripts/lib/case-text.mjs';
import {
  answerCase, buildRequest, callApi, checkRules, estimateCost, nextRunNumber, promptHash, readAnswer, runAll, runSettings,
} from '../scripts/run-eval.mjs';

const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const cases = JSON.parse(readFileSync(new URL('../data/cases.json', import.meta.url), 'utf8'));
const split = JSON.parse(readFileSync(new URL('../data/split.json', import.meta.url), 'utf8'));
const sample = cases[0];
const reply = (obj, extra = {}) => ({ model: config.model, stop_reason: 'end_turn', content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj) }], usage: { input_tokens: 10, output_tokens: 5 }, ...extra });
const good = { label: 'FINE', reason: 'Made-up reason.', quote: null };

test('the model sees only the thread and the three facts', () => {
  const text = caseText(sample);
  assert.ok(!text.includes(sample.id));
  assert.ok(!text.includes(sample.situation));
  // The client's name can appear inside the chat itself, but is never added as a field.
  const outsideMessages = sample.messages.reduce((rest, m) => rest.replace(m.text, ''), text);
  assert.ok(!outsideMessages.includes(sample.client));
  assert.ok(text.includes(`Programme week: ${sample.programmeWeek}`));
  assert.ok(text.includes(`Usually checks in: ${sample.usualCheckIns}`));
  assert.ok(text.includes(`Days since last check-in: ${sample.daysSinceLastCheckIn}`));
  for (const m of sample.messages) assert.ok(text.includes(m.text));
});

test('the request uses the config model and no sampling settings', () => {
  const body = buildRequest(config, 'PROMPT', sample);
  assert.equal(body.model, config.model);
  assert.equal(body.system, 'PROMPT');
  assert.equal(body.output_config.format.type, 'json_schema');
  for (const key of ['temperature', 'top_p', 'top_k', 'thinking']) assert.equal(key in body, false);
});

test('a well formed answer is read', () => {
  assert.deepEqual(readAnswer(reply(good)), { ok: true, answer: good });
  assert.equal(readAnswer(reply({ ...good, quote: 'All good thanks' })).ok, true);
});

test('broken answers are caught', () => {
  assert.equal(readAnswer(reply('not json')).problem, 'not JSON');
  assert.equal(readAnswer(reply({ ...good, extra: 1 })).problem, 'wrong fields');
  assert.equal(readAnswer(reply({ ...good, label: 'MAYBE' })).problem, 'unknown label');
  assert.equal(readAnswer(reply({ ...good, reason: ' ' })).problem, 'no reason');
  assert.equal(readAnswer(reply(good, { stop_reason: 'refusal' })).problem, 'refusal');
  assert.equal(readAnswer(reply(good, { stop_reason: 'max_tokens' })).problem, 'max_tokens');
  assert.equal(readAnswer(null).problem, 'not JSON');
});

test('a badly formed answer gets one retry', async () => {
  const replies = [reply('oops'), reply(good)];
  const call = async () => ({ body: replies.shift() });
  const a = await answerCase(sample, { config, promptText: 'P', call });
  assert.equal(a.label, 'FINE');
  assert.equal(a.attempts.length, 2);
});

test('two badly formed answers are saved as INVALID, with both raw answers', async () => {
  const call = async () => ({ body: reply('oops') });
  const a = await answerCase(sample, { config, promptText: 'P', call });
  assert.equal(a.label, 'INVALID');
  assert.equal(a.attempts.length, 2);
  assert.ok(a.attempts.every((x) => x.raw && x.problem === 'not JSON' && x.at));
});

const base = { prompt: 'a', set: 'practice', final: false, promptText: 'Prompt A text', config, earlierRuns: [] };

test('held-out needs --final', () => {
  assert.throws(() => checkRules({ ...base, set: 'heldout' }), /--final/);
  assert.doesNotThrow(() => checkRules({ ...base, set: 'heldout', final: true }));
});

test('a changed prompt is refused', () => {
  const earlier = { file: 'a-practice-run1.json', prompt: 'a', promptHash: promptHash('Prompt A text'), runSettings: runSettings(config) };
  assert.doesNotThrow(() => checkRules({ ...base, earlierRuns: [earlier] }));
  assert.throws(() => checkRules({ ...base, promptText: 'Prompt A text, edited', earlierRuns: [earlier] }), /frozen/);
});

test('line endings alone do not count as a change', () => {
  assert.equal(promptHash('one\r\ntwo'), promptHash('one\ntwo'));
});

test('a different model or setting is refused', () => {
  const other = { ...config, settings: { ...config.settings, effort: 'high' } };
  const earlier = { file: 'a-practice-run1.json', prompt: 'a', promptHash: 'x', runSettings: runSettings(other) };
  assert.throws(() => checkRules({ ...base, prompt: 'b', earlierRuns: [earlier] }), /same model and settings/);
});

test('run numbers go up and never reuse a file', () => {
  assert.equal(nextRunNumber([], 'a', 'practice'), 1);
  assert.equal(nextRunNumber(['a-practice-run1.json', 'a-practice-run2.json', 'b-practice-run7.json'], 'a', 'practice'), 3);
});

test('rate limits and server errors are retried, then the run stops', async () => {
  let calls = 0;
  const ok = { ok: true, status: 200, json: async () => reply(good), headers: new Map() };
  const busy = { ok: false, status: 429, json: async () => ({}), headers: new Map() };
  const flaky = async () => (++calls < 3 ? busy : ok);
  const result = await callApi('/messages', { key: 'test-key', apiVersion: 'v', body: {}, fetchFn: flaky, waitMs: 1 });
  assert.equal(result.status, 200);
  assert.equal(calls, 3);

  calls = 0;
  const alwaysBusy = async () => { calls += 1; return busy; };
  await assert.rejects(callApi('/messages', { key: 'test-key', apiVersion: 'v', body: {}, fetchFn: alwaysBusy, waitMs: 1 }), /429/);
  assert.equal(calls, 4);
});

test('a bad request is not retried, and the error never shows the key', async () => {
  let calls = 0;
  const bad = async () => { calls += 1; return { ok: false, status: 400, json: async () => ({ error: { type: 'invalid_request_error', message: 'nope' } }), headers: new Map() }; };
  await assert.rejects(
    callApi('/messages', { key: 'test-key-123', apiVersion: 'v', body: {}, fetchFn: bad, waitMs: 1 }),
    (error) => /400 invalid_request_error: nope/.test(error.message) && !error.message.includes('test-key-123'),
  );
  assert.equal(calls, 1);
});

test('at most 3 calls run at once', async () => {
  let running = 0;
  let most = 0;
  await runAll(Array.from({ length: 10 }, (_, i) => i), async () => {
    running += 1;
    most = Math.max(most, running);
    await new Promise((r) => setTimeout(r, 5));
    running -= 1;
  }, 3);
  assert.equal(most, 3);
});

test('a practice run is estimated well under the cost limit', () => {
  const practice = cases.filter((c) => split.practice.includes(c.id));
  const promptText = readFileSync(new URL('../prompts/a.md', import.meta.url), 'utf8');
  const estimate = estimateCost(config, promptText, practice);
  assert.equal(estimate.calls, 40);
  assert.ok(estimate.usd > 0 && estimate.usd * 2 < config.run.askAboveUsd);
});
