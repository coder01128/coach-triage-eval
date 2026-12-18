// Writes data/label-data.js for label.html.
// It leaves out the situation and the set, so the labelling page cannot show them.
// It also picks the 15 practice cases for the second pass, from a fixed seed.
//
// Usage: node scripts/build-label-data.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { seededRandom } from './make-split.mjs';

export const SECOND_PASS_SIZE = 15;
const SECOND_PASS_SEED = 20261218;
const PREFIX = 'window.LABEL_DATA = ';

export function buildLabelData(cases, split) {
  const random = seededRandom(SECOND_PASS_SEED);
  const pool = [...split.practice].sort();
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return {
    cases: cases.map(({ id, client, programmeWeek, usualCheckIns, daysSinceLastCheckIn, messages }) => ({
      id, client, programmeWeek, usualCheckIns, daysSinceLastCheckIn, messages,
    })),
    secondPass: pool.slice(0, SECOND_PASS_SIZE).sort(),
  };
}

export function readLabelDataFile(text) {
  if (!text.startsWith(PREFIX)) throw new Error('label-data.js does not start as expected');
  return JSON.parse(text.slice(PREFIX.length).trim().replace(/;$/, ''));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const read = (file) => JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8'));
  const data = buildLabelData(read('cases.json'), read('split.json'));
  writeFileSync(
    new URL('../data/label-data.js', import.meta.url),
    `${PREFIX}${JSON.stringify(data)};\n`,
  );
  console.log(`Saved data/label-data.js: ${data.cases.length} cases, ${data.secondPass.length} for the second pass.`);
}
