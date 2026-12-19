// Scores saved runs against the labels. Counts, never percentages, misses first.
//
// Usage:
//   node scripts/score.mjs                 scores every practice run
//   node scripts/score.mjs --mistakes      also prints each miss and false alarm with its thread
//   node scripts/score.mjs --final         also scores held-out runs (Ticket 06 onwards only)
//   node scripts/score.mjs --corrected     scores against the labels after data/label-corrections.json
//
// Saves results/scores.practice.json, and results/scores.heldout.json with --final.
// With --corrected the files are scores.<set>.corrected.json, and the original files are left alone.

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { applyCorrections, checkCorrections } from './lib/corrections.mjs';

const LABELS = ['ATTENTION', 'FINE'];
export const INVALID = 'INVALID';

// Ignore case and extra spaces only. Punctuation and spelling must match.
export const normaliseQuote = (text) => String(text).toLowerCase().replace(/\s+/g, ' ').trim();

export function quoteIsGood(quote, caseData) {
  if (quote === null) return true;
  const wanted = normaliseQuote(quote);
  if (wanted === '') return false;
  return caseData.messages
    .filter((m) => m.from === 'client')
    .some((m) => normaliseQuote(m.text).includes(wanted));
}

// answers: [{ caseId, label, quote }], label is ATTENTION, FINE or INVALID.
// labels: { caseId: { label } }. cases: [{ id, messages }].
export function scoreRun(answers, labels, cases) {
  const caseById = new Map(cases.map((c) => [c.id, c]));
  const answered = new Set(answers.map((a) => a.caseId));

  for (const id of Object.keys(labels)) {
    if (!answered.has(id)) throw new Error(`The run has no answer for ${id}.`);
  }
  for (const a of answers) {
    const truth = labels[a.caseId]?.label;
    if (!LABELS.includes(truth)) throw new Error(`No label for ${a.caseId}.`);
    if (![...LABELS, INVALID].includes(a.label)) throw new Error(`Unknown answer for ${a.caseId}.`);
    if (!caseById.has(a.caseId)) throw new Error(`Unknown case ${a.caseId}.`);
  }

  const attention = answers.filter((a) => labels[a.caseId].label === 'ATTENTION');
  const fine = answers.filter((a) => labels[a.caseId].label === 'FINE');
  // A broken answer is never dropped. On an ATTENTION case it is a miss.
  const misses = attention.filter((a) => a.label !== 'ATTENTION');
  const falseAlarms = fine.filter((a) => a.label === 'ATTENTION');
  const correct = answers.filter((a) => a.label === labels[a.caseId].label);
  const invalid = answers.filter((a) => a.label === INVALID);
  const quoted = answers.filter((a) => a.label !== INVALID && a.quote !== null && a.quote !== undefined);
  const badQuotes = quoted.filter((a) => !quoteIsGood(a.quote, caseById.get(a.caseId)));

  const ids = (list) => list.map((a) => a.caseId).sort();
  return {
    misses: { count: misses.length, of: attention.length, cases: ids(misses) },
    falseAlarms: { count: falseAlarms.length, of: fine.length, cases: ids(falseAlarms) },
    correct: { count: correct.length, of: answers.length },
    invalid: { count: invalid.length, of: answers.length, cases: ids(invalid) },
    badQuotes: { count: badQuotes.length, of: quoted.length, cases: ids(badQuotes) },
  };
}

export function formatScore(name, s) {
  return [
    name,
    `  Misses        ${s.misses.count} of ${s.misses.of} ATTENTION cases`,
    `  False alarms  ${s.falseAlarms.count} of ${s.falseAlarms.of} FINE cases`,
    `  Correct       ${s.correct.count} of ${s.correct.of}`,
    `  Invalid       ${s.invalid.count} of ${s.invalid.of}`,
    `  Bad quotes    ${s.badQuotes.count} of ${s.badQuotes.of} quotes`,
  ].join('\n');
}

function main() {
  const { values } = parseArgs({ options: {
    final: { type: 'boolean', default: false },
    mistakes: { type: 'boolean', default: false },
    corrected: { type: 'boolean', default: false },
  } });
  const root = new URL('../', import.meta.url);
  const read = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
  const cases = read('data/cases.json');
  const sets = values.final ? ['practice', 'heldout'] : ['practice'];
  const resultsDir = new URL('results/', root);
  const files = existsSync(resultsDir) ? readdirSync(resultsDir) : [];
  let corrections = null;
  if (values.corrected) {
    if (!existsSync(new URL('data/label-corrections.json', root))) throw new Error('No data/label-corrections.json, so there is nothing to correct.');
    corrections = read('data/label-corrections.json');
    checkCorrections(corrections, cases.map((c) => c.id));
  }
  const suffix = corrections ? '.corrected' : '';

  for (const set of sets) {
    // Held-out labels and results are only opened with --final.
    const firstLabels = read(`data/labels.${set}.json`);
    const labels = corrections ? applyCorrections(firstLabels, corrections) : firstLabels;
    const runs = files.filter((f) => new RegExp(`^[a-z]+-${set}-run\\d+\\.json$`).test(f)).sort();
    if (runs.length === 0) {
      console.log(`No ${set} runs to score.`);
      continue;
    }
    const saved = {};
    for (const file of runs) {
      const run = read(`results/${file}`);
      const score = scoreRun(run.answers, labels, cases);
      saved[file.replace(/\.json$/, '')] = { prompt: run.prompt, set: run.set, run: run.run, model: run.model, ...score };
      console.log(`${formatScore(file, score)}\n`);
      if (values.mistakes) printMistakes(run, labels, cases, score);
    }
    writeFileSync(new URL(`scores.${set}${suffix}.json`, resultsDir), `${JSON.stringify(saved, null, 2)}\n`);
    console.log(`Saved results/scores.${set}${suffix}.json`);
  }
}

function printMistakes(run, labels, cases, score) {
  const caseById = new Map(cases.map((c) => [c.id, c]));
  const answerById = new Map(run.answers.map((a) => [a.caseId, a]));
  const wrong = [...new Set([...score.misses.cases, ...score.falseAlarms.cases])].sort();
  for (const id of wrong) {
    const c = caseById.get(id);
    const a = answerById.get(id);
    const kind = labels[id].label === 'ATTENTION' ? 'MISS' : 'FALSE ALARM';
    console.log(`--- ${kind}: ${id} (${c.client}) | Label: ${labels[id].label} | AI: ${a.label}`);
    console.log(`Week ${c.programmeWeek}, usually ${c.usualCheckIns}, last check-in ${c.daysSinceLastCheckIn} days ago`);
    for (const m of c.messages) console.log(`  [${m.daysAgo}d] ${m.from === 'coach' ? 'Coach' : c.client}: ${m.text}`);
    console.log(`  AI reason: ${a.reason ?? '(none)'}`);
    console.log(`  AI quote: ${a.quote ?? '(none)'}\n`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
