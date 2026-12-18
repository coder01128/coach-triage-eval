// Turns a case into the text the model reads. Every prompt version gets exactly this
// layout, so only the prompt changes between versions.
// It sends the thread, programme week, usual check-ins and days since the last one.
// Nothing else: no ID, no name, no situation.

export const CASE_TEXT_VERSION = 1;

const ago = (days) => (days === 0 ? 'today' : days === 1 ? '1 day ago' : `${days} days ago`);

export function caseText(c) {
  return [
    `Programme week: ${c.programmeWeek}`,
    `Usually checks in: ${c.usualCheckIns}`,
    `Days since last check-in: ${c.daysSinceLastCheckIn}`,
    '',
    'Messages, oldest first:',
    ...c.messages.map((m) => `[${ago(m.daysAgo)}] ${m.from === 'coach' ? 'Coach' : 'Client'}: ${m.text}`),
  ].join('\n');
}
