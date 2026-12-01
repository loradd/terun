#!/usr/bin/env node
// Scans added lines of a git diff for terms of a denylist kept OUTSIDE the repository.
// Usage: node governance/sensitive-scan.mjs [--staged | <base-ref>]
// Terms: env TERUN_SENSITIVE_TERMS (newline separated, e.g. a CI secret) or the local terms file.
// Matches are reported by file and line only; the matched term is never printed.
import { spawnSync } from 'node:child_process';
import { loadContext } from './agent-guard/config.mjs';
import { findSensitiveTerm } from './agent-guard/core.mjs';

const ctx = loadContext();
const fromEnv = (process.env.TERUN_SENSITIVE_TERMS ?? '').split('\n').map((t) => t.trim()).filter(Boolean);
const terms = [...ctx.sensitiveTerms, ...fromEnv];
if (terms.length === 0) {
  console.log('sensitive-scan: no denylist configured, skipping.');
  process.exit(0);
}

const arg = process.argv[2] ?? '--staged';
const diffArgs = arg === '--staged' ? ['diff', '--cached', '-U0'] : ['diff', '-U0', `${arg}...HEAD`];
const diff = spawnSync('git', diffArgs, { cwd: ctx.root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
if (diff.status !== 0) {
  console.error(diff.stderr);
  process.exit(2);
}

let file = '';
let line = 0;
const hits = [];
for (const l of diff.stdout.split('\n')) {
  if (l.startsWith('+++ ')) file = l.slice(6);
  else if (l.startsWith('@@')) line = Number(/\+(\d+)/.exec(l)?.[1] ?? 0) - 1;
  else if (l.startsWith('+')) {
    line++;
    if (findSensitiveTerm(l.slice(1), terms)) hits.push(`${file}:${line}`);
  }
}
if (hits.length > 0) {
  console.error(`sensitive-scan: denylisted terms found (terms not shown):\n${hits.join('\n')}`);
  process.exit(1);
}
console.log('sensitive-scan: clean.');
