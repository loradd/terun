// Incremental mutation testing (L1, QG-003): mutates only the source files changed against a base.
// Usage: node governance/mutation/changed.mjs [base]   (default base: origin/main)
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mutationTargets } from './targets.mjs';

const base = process.argv[2] ?? 'origin/main';
const diff = spawnSync('git', ['diff', '--name-only', '--diff-filter=ACMR', `${base}...HEAD`], {
  encoding: 'utf8',
});
if (diff.status !== 0) {
  process.stderr.write(diff.stderr);
  process.exit(diff.status ?? 1);
}
const files = mutationTargets(diff.stdout.split('\n').filter(Boolean)).filter((f) => existsSync(f));
if (files.length === 0) {
  console.log(`mutation: no changed source files against ${base}; nothing to mutate.`);
  process.exit(0);
}
console.log(`mutation: ${files.length} changed source file(s) against ${base}:\n  ${files.join('\n  ')}`);
const run = spawnSync(
  'pnpm',
  ['exec', 'stryker', 'run', 'governance/mutation/stryker.config.mjs', '--mutate', files.join(',')],
  { stdio: 'inherit' },
);
process.exit(run.status ?? 1);
