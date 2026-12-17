// Looks for key-shaped strings in the project files and the full git history.
// Prints only the file or commit where one was found, never the key itself.
//
// Usage: node scripts/check-secrets.mjs
// Exit code: 0 = clean, 1 = something found, 2 = the check could not run

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PATTERNS = [
  ['Anthropic key', /sk-ant-[A-Za-z0-9_-]{16,}/],
  ['"sk-" style key', /\bsk-(?!ant-)[A-Za-z0-9_-]{20,}/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/],
  ['AWS access key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['Google API key', /\bAIza[A-Za-z0-9_-]{30,}/],
  ['Slack token', /\bxox[abeoprs]-[A-Za-z0-9-]{10,}/],
  ['JSON web token', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\./],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['value set for a key, token or secret', /[A-Z0-9_]*(?:API_KEY|TOKEN|SECRET|PASSWORD)["']?\s*[:=]\s*["']?[A-Za-z0-9_\-/+]{16,}/],
];

// Git output and files are read as latin1 so that no byte is lost. Null bytes are
// removed so that UTF-16 files, which Windows PowerShell can create, are also read.
function keyTypesIn(text) {
  const clean = text.replaceAll('\0', '');
  return PATTERNS.filter(([, pattern]) => pattern.test(clean)).map(([name]) => name);
}

function git(args, encoding = 'latin1') {
  return execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
    encoding,
    maxBuffer: 500 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function scanFiles() {
  const found = new Set();
  const list = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard'], 'utf8');
  const files = [...new Set(list.split('\0').filter(Boolean))];
  let scanned = 0;

  for (const file of files) {
    let text;
    try {
      text = readFileSync(file, 'latin1');
    } catch (error) {
      // Deleted but not committed yet. The history scan still covers it.
      if (error.code === 'ENOENT') continue;
      throw new Error(`could not read ${file} (${error.code})`);
    }
    scanned += 1;
    for (const type of keyTypesIn(text)) found.add(`File ${file}: ${type}`);
  }
  return { found, scanned };
}

function scanHistory() {
  const found = new Set();
  const marker = `commit-${randomUUID()}`;
  const log = git([
    'log', '--all', '-p', '-m', '--text', '--no-renames', '--no-color',
    '--no-ext-diff', '--no-textconv', '--src-prefix=a/', '--dst-prefix=b/',
    `--format=${marker} %h%n%B`,
  ]);

  const commits = new Set();
  let commit = '';
  let file = '';
  let part = 'message';

  for (const line of log.split('\n')) {
    if (line.startsWith(marker)) {
      commit = line.slice(marker.length + 1).trim();
      commits.add(commit);
      part = 'message';
    } else if (line.startsWith('diff --git ')) {
      part = 'header';
    } else if (part === 'header') {
      if (line.startsWith('+++ ')) {
        file = Buffer.from(line.slice(4).replace(/^b\//, '').trim(), 'latin1').toString('utf8');
      }
      if (line.startsWith('@@')) part = 'content';
    } else if (part === 'message') {
      for (const type of keyTypesIn(line)) found.add(`Commit ${commit}, in the commit message: ${type}`);
    } else if (line.startsWith('+')) {
      // Only added lines. That names the commit where the key first appeared.
      for (const type of keyTypesIn(line.slice(1))) found.add(`Commit ${commit}, ${file}: ${type}`);
    }
  }
  return { found, scanned: commits.size };
}

try {
  process.chdir(git(['rev-parse', '--show-toplevel'], 'utf8').trim());
  if (git(['rev-parse', '--is-shallow-repository']).trim() === 'true') {
    throw new Error('this copy of the repo does not have the full history');
  }

  const files = scanFiles();
  const history = scanHistory();
  const found = [...files.found, ...history.found];

  console.log(`Checked ${files.scanned} files and ${history.scanned} commits.`);
  if (found.length === 0) {
    console.log('No keys found.');
  } else {
    console.log(`Found ${found.length} possible key(s). The values are not shown.`);
    for (const item of found) console.log(`- ${item}`);
    console.log('If any of these is real, revoke it now. Deleting the file is not enough.');
    process.exitCode = 1;
  }
} catch (error) {
  // Only the first line, and never the output of git, which could contain a key.
  console.error(`The check could not run: ${String(error.message).split('\n')[0]}`);
  process.exitCode = 2;
}
