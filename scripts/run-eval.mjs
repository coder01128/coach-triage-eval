// Runs one prompt over one set of cases and saves every answer.
//
// Usage (in a terminal in the project folder):
//   node --env-file=.env scripts/run-eval.mjs --prompt a --set practice
//   node scripts/run-eval.mjs --prompt a --set practice --dry-run    shows calls and cost, calls nothing
//   ... --set heldout --final                                        only from Ticket 06
//   ... --confirm-cost                                               needed when the estimate is above the limit in config.json
//
// It refuses to run if the prompt changed since its first run, if the model or settings
// differ from earlier runs, or if the held-out set is asked for without --final.
// It never overwrites a results file and never prints the API key.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { CASE_TEXT_VERSION, caseText } from './lib/case-text.mjs';

const API = 'https://api.anthropic.com/v1';
const LABELS = ['ATTENTION', 'FINE'];
const RETRY_STATUSES = new Set([408, 409, 429, 500, 502, 503, 504, 529]);
const ESTIMATED_OUTPUT_TOKENS = 1000;

export const ANSWER_SCHEMA = {
  type: 'object',
  properties: {
    label: { type: 'string', enum: LABELS },
    reason: { type: 'string' },
    quote: { anyOf: [{ type: 'string' }, { type: 'null' }] },
  },
  required: ['label', 'reason', 'quote'],
  additionalProperties: false,
};

export const promptHash = (text) => createHash('sha256').update(text.replace(/\r\n/g, '\n')).digest('hex');

// Everything that must stay the same across prompt versions.
export function runSettings(config) {
  return { model: config.model, settings: config.settings, answerSchema: ANSWER_SCHEMA, caseTextVersion: CASE_TEXT_VERSION };
}

export function buildRequest(config, promptText, caseData) {
  return {
    model: config.model,
    max_tokens: config.settings.maxTokens,
    system: promptText,
    messages: [{ role: 'user', content: caseText(caseData) }],
    output_config: { effort: config.settings.effort, format: { type: 'json_schema', schema: ANSWER_SCHEMA } },
  };
}

// Returns { ok: true, answer } or { ok: false, problem }. Never throws.
export function readAnswer(body) {
  if (body?.stop_reason === 'refusal') return { ok: false, problem: 'refusal' };
  if (body?.stop_reason === 'max_tokens') return { ok: false, problem: 'max_tokens' };
  const text = (body?.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, problem: 'not JSON' };
  }
  const keys = parsed && typeof parsed === 'object' ? Object.keys(parsed).sort().join(',') : '';
  if (keys !== 'label,quote,reason') return { ok: false, problem: 'wrong fields' };
  if (!LABELS.includes(parsed.label)) return { ok: false, problem: 'unknown label' };
  if (typeof parsed.reason !== 'string' || parsed.reason.trim() === '') return { ok: false, problem: 'no reason' };
  if (parsed.quote !== null && typeof parsed.quote !== 'string') return { ok: false, problem: 'bad quote field' };
  return { ok: true, answer: parsed };
}

export function checkRules({ prompt, set, final, promptText, config, earlierRuns }) {
  if (!/^[a-z]$/.test(prompt)) throw new Error('--prompt must be one letter, such as a.');
  if (!['practice', 'heldout'].includes(set)) throw new Error('--set must be practice or heldout.');
  if (set === 'heldout' && !final) throw new Error('The held-out set is only run in Ticket 06, with --final.');
  if (config.settings === null) throw new Error('config.json has no settings yet.');
  const hash = promptHash(promptText);
  const settings = JSON.stringify(runSettings(config));
  for (const run of earlierRuns) {
    if (run.prompt === prompt && run.promptHash !== hash) {
      throw new Error(`prompts/${prompt}.md changed after its first run. A prompt that has been run is frozen: make the next version instead.`);
    }
    if (JSON.stringify(run.runSettings) !== settings) {
      throw new Error(`The model or settings differ from ${run.file}. Every version must use the same model and settings.`);
    }
  }
  return hash;
}

export function nextRunNumber(files, prompt, set) {
  const pattern = new RegExp(`^${prompt}-${set}-run(\\d+)\\.json$`);
  const numbers = files.map((f) => f.match(pattern)?.[1]).filter(Boolean).map(Number);
  return numbers.length === 0 ? 1 : Math.max(...numbers) + 1;
}

export function estimateCost(config, promptText, cases) {
  // About 3 characters per token, which errs on the high side for this tokenizer.
  const inputTokens = cases.reduce((sum, c) => sum + Math.ceil((promptText.length + caseText(c).length + 600) / 3), 0);
  const outputTokens = cases.length * ESTIMATED_OUTPUT_TOKENS;
  const usd = (inputTokens * config.price.inputUsdPerMillion + outputTokens * config.price.outputUsdPerMillion) / 1e6;
  return { calls: cases.length, inputTokens, outputTokens, usd };
}

export const costOf = (config, usage) =>
  (usage.input_tokens * config.price.inputUsdPerMillion + usage.output_tokens * config.price.outputUsdPerMillion) / 1e6;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// One HTTP call with retries for rate limits and server errors. Other errors stop the run.
export async function callApi(path, { key, apiVersion, body, fetchFn = fetch, maxRetries = 3, waitMs = 2000 }) {
  for (let attempt = 0; ; attempt += 1) {
    let response;
    try {
      response = await fetchFn(`${API}${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { 'x-api-key': key, 'anthropic-version': apiVersion, 'content-type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (error) {
      if (attempt < maxRetries) { await sleep(waitMs * 2 ** attempt); continue; }
      throw new Error(`Could not reach the API: ${error.message}`);
    }
    if (response.ok) return { status: response.status, body: await response.json() };
    if (RETRY_STATUSES.has(response.status) && attempt < maxRetries) {
      const retryAfter = Number(response.headers?.get?.('retry-after'));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : waitMs * 2 ** attempt);
      continue;
    }
    let detail = '';
    try {
      const err = await response.json();
      detail = `${err?.error?.type ?? ''}: ${err?.error?.message ?? ''}`;
    } catch { /* no body */ }
    const error = new Error(`API error ${response.status} ${detail}`.trim());
    error.status = response.status;
    throw error;
  }
}

// Asks the model about one case. A badly formed answer gets one more try, then INVALID.
export async function answerCase(caseData, { config, promptText, call }) {
  const attempts = [];
  for (let i = 0; i < 2; i += 1) {
    const { body } = await call('/messages', buildRequest(config, promptText, caseData));
    const read = readAnswer(body);
    attempts.push({ at: new Date().toISOString(), model: body?.model ?? null, problem: read.ok ? null : read.problem, raw: body });
    if (read.ok) {
      return { caseId: caseData.id, ...read.answer, attempts };
    }
  }
  return { caseId: caseData.id, label: 'INVALID', reason: null, quote: null, attempts };
}

export async function runAll(cases, worker, parallel) {
  const results = new Array(cases.length);
  let next = 0;
  let failure = null;
  async function lane() {
    while (next < cases.length && !failure) {
      const index = next;
      next += 1;
      try {
        results[index] = await worker(cases[index]);
      } catch (error) {
        failure = error;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(parallel, cases.length) }, lane));
  if (failure) throw failure;
  return results;
}

export function sumUsage(answers) {
  const total = { input_tokens: 0, output_tokens: 0 };
  for (const a of answers) {
    for (const attempt of a.attempts) {
      total.input_tokens += attempt.raw?.usage?.input_tokens ?? 0;
      total.output_tokens += attempt.raw?.usage?.output_tokens ?? 0;
    }
  }
  return total;
}

async function checkModel(config, key) {
  try {
    await callApi(`/models/${config.model}`, { key, apiVersion: config.settings.apiVersion });
  } catch (error) {
    if (error.status !== 404) throw error;
    const { body } = await callApi('/models?limit=1000', { key, apiVersion: config.settings.apiVersion });
    const haiku = (body.data ?? []).map((m) => m.id).filter((id) => id.includes('haiku'));
    throw new Error(`${config.model} is not available. Haiku models that are: ${haiku.join(', ') || 'none'}.`);
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      prompt: { type: 'string' },
      set: { type: 'string' },
      final: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      'confirm-cost': { type: 'boolean', default: false },
    },
  });
  const root = new URL('../', import.meta.url);
  const read = (path) => readFileSync(new URL(path, root), 'utf8');
  const config = JSON.parse(read('config.json'));
  const prompt = values.prompt ?? '';
  const set = values.set ?? '';
  const promptPath = new URL(`prompts/${prompt}.md`, root);
  if (!/^[a-z]$/.test(prompt) || !existsSync(promptPath)) throw new Error(`No prompt called "${prompt}" in prompts/.`);
  const promptText = readFileSync(promptPath, 'utf8');

  const resultsDir = new URL('results/', root);
  mkdirSync(resultsDir, { recursive: true });
  const files = readdirSync(resultsDir);
  // Only file names of held-out runs are read before --final, never their answers.
  const runFiles = files.filter((f) => /^[a-z]-(practice|heldout)-run\d+\.json$/.test(f));
  const readable = values.final ? runFiles : runFiles.filter((f) => f.includes('-practice-'));
  const earlierRuns = readable.map((f) => ({ file: f, ...JSON.parse(read(`results/${f}`)) }));
  const hash = checkRules({ prompt, set, final: values.final, promptText, config, earlierRuns });

  const split = JSON.parse(read('data/split.json'));
  const ids = new Set(split[set]);
  const cases = JSON.parse(read('data/cases.json')).filter((c) => ids.has(c.id));
  const estimate = estimateCost(config, promptText, cases);
  console.log(`Prompt ${prompt}, ${set} set: ${estimate.calls} calls to ${config.model}, at most ${estimate.calls * 2} if every answer needs its retry.`);
  console.log(`Estimated cost: $${estimate.usd.toFixed(4)} (about ${estimate.inputTokens} input and ${estimate.outputTokens} output tokens).`);
  if (estimate.usd * 2 > config.run.askAboveUsd && !values['confirm-cost']) {
    throw new Error(`The cost could pass $${config.run.askAboveUsd}. Check the cost first, then run again with --confirm-cost.`);
  }
  if (values['dry-run']) {
    console.log('Dry run: nothing was sent.');
    return;
  }

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('No ANTHROPIC_API_KEY. Put it in .env and run with: node --env-file=.env scripts/run-eval.mjs ...');
  await checkModel(config, key);

  const number = nextRunNumber(files, prompt, set);
  const file = `${prompt}-${set}-run${number}.json`;
  const startedAt = new Date().toISOString();
  const call = async (path, body) => callApi(path, { key, apiVersion: config.settings.apiVersion, body, maxRetries: config.run.maxRetries });
  let done = 0;
  const answers = await runAll(cases, async (c) => {
    const answer = await answerCase(c, { config, promptText, call });
    done += 1;
    process.stdout.write(`\r${done} of ${cases.length} answered`);
    return answer;
  }, config.run.maxParallelCalls);
  process.stdout.write('\n');

  const usage = sumUsage(answers);
  const result = {
    prompt, set, run: number, model: config.model, promptHash: hash, promptFile: `prompts/${prompt}.md`,
    runSettings: runSettings(config), startedAt, finishedAt: new Date().toISOString(),
    usage, costUsd: Number(costOf(config, usage).toFixed(6)),
    answers: answers.sort((a, b) => a.caseId.localeCompare(b.caseId)),
  };
  writeFileSync(new URL(file, resultsDir), `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx' });
  const invalid = answers.filter((a) => a.label === 'INVALID').length;
  console.log(`Saved results/${file}: ${answers.length} answers, ${invalid} invalid. Cost $${result.costUsd.toFixed(4)}.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
