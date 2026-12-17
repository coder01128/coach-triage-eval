// Checks data/cases.json and data/split.json.
//
// Usage: node scripts/validate-cases.mjs
// Exit code: 0 = valid, 1 = problems found

import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';
import { makeSplit } from './make-split.mjs';

export const SITUATIONS = [
  'goes-quiet',
  'polite-brush-off',
  'open-frustration',
  'jokes-or-exaggeration',
  'planned-absence',
  'life-event',
  'tone-changing',
  'good-news-hidden-problem',
  'practical-question',
  'symptom-or-medicine',
];
const CASES_PER_SITUATION = 6;
const CASE_FIELDS = ['id', 'client', 'programmeWeek', 'usualCheckIns', 'daysSinceLastCheckIn', 'situation', 'messages'];
const MESSAGE_FIELDS = ['daysAgo', 'from', 'text'];

const isWhole = (value, min) => Number.isInteger(value) && value >= min;
const repeated = (list) => [...new Set(list.filter((item, i) => list.indexOf(item) !== i))];

// Only the expected fields are allowed, so a label or a note cannot slip in.
function checkFields(thing, expected, name) {
  const actual = Object.keys(thing);
  return [
    ...actual.filter((f) => !expected.includes(f)).map((f) => `${name}: unexpected field "${f}"`),
    ...expected.filter((f) => !actual.includes(f)).map((f) => `${name}: missing field "${f}"`),
  ];
}

function checkCase(c) {
  const name = c.id ?? 'case with no id';
  const problems = checkFields(c, CASE_FIELDS, name);
  if (problems.length > 0) return problems;

  if (!/^case-\d{3}$/.test(c.id)) problems.push(`${name}: id should look like case-001`);
  if (!/^\p{L}+$/u.test(c.client)) problems.push(`${name}: client should be one first name`);
  if (!isWhole(c.programmeWeek, 1)) problems.push(`${name}: programmeWeek should be 1 or more`);
  if (!/^(daily|[1-7] per week)$/.test(c.usualCheckIns)) problems.push(`${name}: usualCheckIns should be "daily" or "3 per week"`);
  if (!SITUATIONS.includes(c.situation)) problems.push(`${name}: unknown situation "${c.situation}"`);
  if (!Array.isArray(c.messages) || c.messages.length < 3 || c.messages.length > 8) {
    return [...problems, `${name}: should have 3 to 8 messages`];
  }

  c.messages.forEach((m, i) => {
    const where = `${name}, message ${i + 1}`;
    problems.push(...checkFields(m, MESSAGE_FIELDS, where));
    if (!isWhole(m.daysAgo, 0)) problems.push(`${where}: daysAgo should be 0 or more`);
    if (!['coach', 'client'].includes(m.from)) problems.push(`${where}: from should be coach or client`);
    if (typeof m.text !== 'string' || m.text.trim() === '') problems.push(`${where}: has no text`);
    if (/\d{7,}|https?:|@/.test(String(m.text).replace(/[\s-]/g, ''))) problems.push(`${where}: looks like it has a phone number, link or address`);
    if (i > 0 && m.daysAgo > c.messages[i - 1].daysAgo) problems.push(`${where}: is out of order, oldest should be first`);
  });

  const lastFromClient = c.messages.findLast((m) => m.from === 'client');
  if (!lastFromClient) problems.push(`${name}: has no message from the client`);
  else if (c.daysSinceLastCheckIn !== lastFromClient.daysAgo) {
    problems.push(`${name}: daysSinceLastCheckIn does not match the client's last message`);
  }
  return problems;
}

export function validateCases(cases) {
  const problems = cases.flatMap(checkCase);
  for (const situation of SITUATIONS) {
    const count = cases.filter((c) => c.situation === situation).length;
    if (count !== CASES_PER_SITUATION) problems.push(`${situation}: has ${count} cases, should be ${CASES_PER_SITUATION}`);
  }
  for (const id of repeated(cases.map((c) => c.id))) problems.push(`${id}: id is used more than once`);
  for (const client of repeated(cases.map((c) => c.client))) problems.push(`${client}: name is used more than once`);
  return problems;
}

// Making the split again also proves the counts and that every case is in one set.
export function validateSplit(cases, split) {
  return isDeepStrictEqual(split, makeSplit(cases, split.seed))
    ? []
    : ['split.json: does not match the split made from its own seed'];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const read = (file) => JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8'));
  const cases = read('cases.json');
  const split = read('split.json');
  const problems = [...validateCases(cases), ...validateSplit(cases, split)];

  if (problems.length > 0) {
    console.error(`Found ${problems.length} problem(s):`);
    for (const problem of problems) console.error(`- ${problem}`);
    process.exitCode = 1;
  } else {
    console.log(`Valid: ${cases.length} cases, ${SITUATIONS.length} situations, ${split.practice.length} practice, ${split.heldout.length} held-out. No label fields.`);
  }
}
