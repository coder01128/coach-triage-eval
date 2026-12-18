// Writes data/page-data.js for index.html, the public results page.
// Every number on the page is worked out here from the saved results files,
// with the same scoring code as score.mjs, so the page cannot drift from them.
//
// Run it only after the final score (Ticket 06): it reads the held-out labels.
//   node scripts/build-page-data.mjs

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { scoreRun } from './score.mjs';

const SITUATION_NAMES = {
  'goes-quiet': 'Goes quiet',
  'polite-brush-off': 'Polite brush-off',
  'open-frustration': 'Open frustration',
  'jokes-or-exaggeration': 'Jokes or exaggeration',
  'planned-absence': 'Planned absence',
  'life-event': 'Life event',
  'tone-changing': 'Tone changing',
  'good-news-hidden-problem': 'Good news, hidden problem',
  'practical-question': 'Practical question',
  'symptom-or-medicine': 'Symptom or medicine',
};

export function buildPageData({ cases, split, labels, runs, versions }) {
  const setOf = (id) => (split.practice.includes(id) ? 'practice' : 'heldout');
  const caseById = new Map(cases.map((c) => [c.id, c]));

  const scoredRuns = runs
    .map((run) => {
      const setLabels = labels[run.set];
      const score = scoreRun(run.answers, setLabels, cases.filter((c) => setOf(c.id) === run.set));
      return { prompt: run.prompt, set: run.set, run: run.run, model: run.model, costUsd: run.costUsd, score, answers: run.answers };
    })
    .sort((a, b) => a.set.localeCompare(b.set) || a.prompt.localeCompare(b.prompt) || a.run - b.run);

  if (!scoredRuns.some((r) => r.set === 'heldout')) throw new Error('No held-out runs yet. Build the page after the final score.');

  const pageCases = cases.map((c) => {
    const set = setOf(c.id);
    const answers = scoredRuns
      .filter((r) => r.set === set)
      .map((r) => {
        const a = r.answers.find((x) => x.caseId === c.id);
        return { prompt: r.prompt, run: r.run, label: a.label, reason: a.reason, quote: a.quote };
      });
    return {
      id: c.id,
      client: c.client,
      set,
      situation: SITUATION_NAMES[c.situation] ?? c.situation,
      programmeWeek: c.programmeWeek,
      usualCheckIns: c.usualCheckIns,
      daysSinceLastCheckIn: c.daysSinceLastCheckIn,
      messages: c.messages,
      label: labels[set][c.id].label,
      answers,
    };
  });

  return {
    model: scoredRuns[0].model,
    final: versions.final,
    comparison: versions.comparison,
    versions: versions.versions,
    runs: scoredRuns.map(({ answers, ...rest }) => rest),
    totalCostUsd: Number(scoredRuns.reduce((sum, r) => sum + r.costUsd, 0).toFixed(4)),
    counts: {
      practice: split.practice.length,
      heldout: split.heldout.length,
      practiceAttention: Object.values(labels.practice).filter((l) => l.label === 'ATTENTION').length,
      heldoutAttention: Object.values(labels.heldout).filter((l) => l.label === 'ATTENTION').length,
    },
    cases: pageCases.filter((c) => caseById.has(c.id)),
  };
}

function main() {
  const root = new URL('../', import.meta.url);
  const read = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
  const files = readdirSync(new URL('results/', root)).filter((f) => /^[a-z]-(practice|heldout)-run\d+\.json$/.test(f));
  const data = buildPageData({
    cases: read('data/cases.json'),
    split: read('data/split.json'),
    labels: { practice: read('data/labels.practice.json'), heldout: read('data/labels.heldout.json') },
    runs: files.map((f) => read(`results/${f}`)),
    versions: read('data/versions.json'),
  });
  // Escape "<" so no text in the data can close the script tag.
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  writeFileSync(new URL('data/page-data.js', root), `// Made by scripts/build-page-data.mjs. Do not edit by hand.\nwindow.PAGE_DATA = ${json};\n`);
  console.log(`Wrote data/page-data.js: ${data.cases.length} cases, ${data.runs.length} runs.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
