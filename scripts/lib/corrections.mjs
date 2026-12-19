// Label corrections decided by me after the guide audit.
//
// data/label-corrections.json holds one entry per changed case:
//   { "case-000": { "from": "FINE", "to": "ATTENTION", "reason": "...", "decided": "2026-12-19" } }
//
// The first labels are never edited. Corrected scores are worked out by applying
// these entries on top of them, so both the original and the corrected score can be shown.

const LABELS = ['ATTENTION', 'FINE'];

// Checks every entry. Errors name case IDs only.
export function checkCorrections(corrections, caseIds) {
  if (!corrections || typeof corrections !== 'object' || Array.isArray(corrections)) {
    throw new Error('label-corrections.json must be an object keyed by case ID.');
  }
  const problems = [];
  for (const [id, c] of Object.entries(corrections)) {
    if (!caseIds.includes(id)) problems.push(`${id}: no such case`);
    else if (!LABELS.includes(c?.from) || !LABELS.includes(c?.to)) problems.push(`${id}: "from" and "to" must each be a label`);
    else if (c.from === c.to) problems.push(`${id}: "from" and "to" are the same`);
    else if (typeof c.reason !== 'string' || c.reason.trim() === '') problems.push(`${id}: no reason given`);
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(c.decided ?? '')) problems.push(`${id}: "decided" must be a date like 2026-12-19`);
  }
  if (problems.length > 0) throw new Error(`label-corrections.json has problems:\n  ${problems.join('\n  ')}`);
}

// Returns a corrected copy of one set's labels. Entries for the other set are skipped.
// An entry whose "from" does not match the current label is refused, so a stale entry
// can never change the wrong label.
export function applyCorrections(labels, corrections) {
  const out = Object.fromEntries(Object.entries(labels).map(([id, l]) => [id, { ...l }]));
  for (const [id, c] of Object.entries(corrections)) {
    if (!(id in out)) continue;
    if (out[id].label !== c.from) throw new Error(`${id}: the correction expects a different first label. Check label-corrections.json.`);
    out[id].label = c.to;
  }
  return out;
}
