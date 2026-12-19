// Imports a file downloaded from label.html.
//
// First pass:  writes data/labels.practice.json and data/labels.heldout.json.
// Second pass: writes data/labels.second-pass.json and says how many match the first pass.
// Guide audit: writes data/labels.audit.json and lists every case where the audit answer
//              differs from the first pass, for me to decide on. It changes no label.
//
// It never prints a label, a note or the file's contents for the first or second pass.
// The guide audit runs after the final score, so it may show both labels for a case.
//
// Usage:
//   node scripts/import-labels.mjs                        looks in your Downloads folder
//   node scripts/import-labels.mjs --file <path>          imports that file
//   node scripts/import-labels.mjs --delete-after         deletes the download once imported
//   node scripts/import-labels.mjs --data <folder>        writes somewhere other than data\ (for testing)

import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { buildLabelData } from './build-label-data.mjs';

const LABELS = ['ATTENTION', 'FINE'];

// Checks the download and splits it. Errors name case IDs only, never a label.
export function splitLabels(file, cases, split) {
  if (!file || file.format !== 'coach-triage-eval-labels' || file.version !== 1) {
    throw new Error('This is not a labels file from label.html.');
  }
  if (!['first', 'second', 'audit'].includes(file.mode)) throw new Error('The file does not say which pass it is from.');
  if (!file.labels || typeof file.labels !== 'object') throw new Error('The file has no labels.');

  const expected = file.mode === 'second'
    ? buildLabelData(cases, split).secondPass
    : cases.map((c) => c.id);
  const given = Object.keys(file.labels);
  const problems = [];

  const unknown = given.filter((id) => !expected.includes(id));
  if (unknown.length > 0) problems.push(`Cases that should not be in this file: ${unknown.join(', ')}`);

  const missing = expected.filter((id) => !LABELS.includes(file.labels[id]?.label));
  if (missing.length > 0) problems.push(`${missing.length} case(s) have no answer: ${missing.join(', ')}`);

  if (problems.length > 0) throw new Error(problems.join('\n'));

  const pick = (ids) => Object.fromEntries([...ids].sort().map((id) => {
    const { label, unsure = false, note = '' } = file.labels[id];
    return [id, { label, unsure: Boolean(unsure), note: String(note) }];
  }));

  if (file.mode === 'first') return { mode: 'first', practice: pick(split.practice), heldout: pick(split.heldout) };
  if (file.mode === 'audit') return { mode: 'audit', audit: pick(expected) };
  return { mode: 'second', secondPass: pick(expected) };
}

// Lists the cases where the guide audit differs from the first pass, sorted by case ID.
export function auditDifferences(audit, first) {
  return Object.keys(audit).sort()
    .filter((id) => first[id]?.label !== audit[id].label)
    .map((id) => ({ caseId: id, first: first[id]?.label ?? null, audit: audit[id].label, note: audit[id].note }));
}

export function countMatches(secondPass, practice) {
  const ids = Object.keys(secondPass);
  return { matched: ids.filter((id) => practice[id]?.label === secondPass[id].label).length, total: ids.length };
}

function findDownload() {
  const folder = join(homedir(), 'Downloads');
  const found = existsSync(folder)
    ? readdirSync(folder).filter((name) => /^labels-export.*\.json$/i.test(name))
    : [];
  if (found.length === 1) return join(folder, found[0]);
  if (found.length === 0) throw new Error(`No labels-export file found in ${folder}. Use --file <path>.`);
  throw new Error(`More than one labels file in ${folder}:\n${found.map((n) => `  ${n}`).join('\n')}\nChoose one with --file <path>.`);
}

function writeNew(path, value) {
  // "wx" fails if the file exists. Labels are never replaced by an import.
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx' });
}

function main() {
  const { values } = parseArgs({
    options: {
      file: { type: 'string' },
      data: { type: 'string' },
      'delete-after': { type: 'boolean', default: false },
    },
  });
  const dataDir = resolve(values.data ?? fileURLToPath(new URL('../data', import.meta.url)));
  const source = values.file ? resolve(values.file) : findDownload();
  const read = (name) => JSON.parse(readFileSync(join(dataDir, name), 'utf8'));
  const cases = read('cases.json');
  const split = read('split.json');

  let file;
  try {
    file = JSON.parse(readFileSync(source, 'utf8'));
  } catch {
    throw new Error(`Could not read ${source} as a labels file.`);
  }
  const result = splitLabels(file, cases, split);

  if (result.mode === 'first') {
    const targets = ['labels.practice.json', 'labels.heldout.json'].map((n) => join(dataDir, n));
    const existing = targets.filter((t) => existsSync(t));
    if (existing.length > 0) throw new Error(`Labels are already imported, nothing changed: ${existing.join(', ')}`);
    writeNew(targets[0], result.practice);
    writeNew(targets[1], result.heldout);
    console.log(`Imported ${Object.keys(result.practice).length} practice labels and ${Object.keys(result.heldout).length} held-out labels.`);
  } else if (result.mode === 'audit') {
    const first = { ...read('labels.practice.json'), ...read('labels.heldout.json') };
    writeNew(join(dataDir, 'labels.audit.json'), result.audit);
    const differences = auditDifferences(result.audit, first);
    const total = Object.keys(result.audit).length;
    console.log(`Imported ${total} guide-audit labels. ${total - differences.length} of ${total} match the first pass.`);
    if (differences.length > 0) {
      console.log('\nCases where the audit differs (no label has been changed):');
      for (const d of differences) {
        const set = split.practice.includes(d.caseId) ? 'practice' : 'held-out';
        console.log(`  ${d.caseId} (${set}): first ${d.first}, audit ${d.audit}${d.note ? ` | note: ${d.note}` : ''}`);
      }
      console.log('\nFor each one, decide which label stands and why. Only decided changes go into data/label-corrections.json.');
    }
  } else {
    const practicePath = join(dataDir, 'labels.practice.json');
    if (!existsSync(practicePath)) throw new Error('Import the first pass before the second pass.');
    writeNew(join(dataDir, 'labels.second-pass.json'), result.secondPass);
    const { matched, total } = countMatches(result.secondPass, read('labels.practice.json'));
    console.log(`Imported ${total} second-pass labels. ${matched} of ${total} match the first pass.`);
  }

  if (values['delete-after']) {
    unlinkSync(source);
    console.log(`Deleted ${source}.`);
  } else {
    console.log(`The download is still at ${source}.`);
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

