// Chooses which cases are practice and which are held-out: 4 and 2 per situation.
// The same cases and seed always give the same split.
//
// Usage: node scripts/make-split.mjs
// It refuses to run if data/split.json already exists.

import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const PRACTICE_PER_SITUATION = 4;
const SEED = 20261217;

// Mulberry32, a small random number generator that can be given a seed.
// Math.random() cannot, so its choices could not be repeated.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeSplit(cases, seed) {
  const random = seededRandom(seed);
  const practice = [];
  const heldout = [];

  for (const situation of [...new Set(cases.map((c) => c.situation))].sort()) {
    const ids = cases.filter((c) => c.situation === situation).map((c) => c.id).sort();
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    practice.push(...ids.slice(0, PRACTICE_PER_SITUATION));
    heldout.push(...ids.slice(PRACTICE_PER_SITUATION));
  }
  return { seed, practice: practice.sort(), heldout: heldout.sort() };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const cases = JSON.parse(readFileSync(new URL('../data/cases.json', import.meta.url), 'utf8'));
  const split = makeSplit(cases, SEED);
  try {
    // "wx" fails if the file exists, so a split can never be quietly replaced.
    writeFileSync(new URL('../data/split.json', import.meta.url), `${JSON.stringify(split, null, 2)}\n`, { flag: 'wx' });
    console.log(`Saved data/split.json: ${split.practice.length} practice, ${split.heldout.length} held-out.`);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.error('data/split.json already exists. The split is made once and never changed.');
    process.exitCode = 1;
  }
}
