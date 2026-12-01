// Mutation testing (capability quality-gates: QG-003 on L1 for changed files, QG-008 for full runs).
// Protected: thresholds only go up (QG-010). Run from the repository root:
//   pnpm mutation          full run over every TypeScript workspace package
//   pnpm mutation:changed  only the files changed against the base branch (L1)
import { MUTATE } from './targets.mjs';

/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  packageManager: 'pnpm',
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: 'governance/mutation/vitest.config.mjs' },
  mutate: MUTATE,
  // Not needed by tests; agent skill folders are symlinks the sandbox cannot copy.
  ignorePatterns: ['.claude', '.agents', 'reports'],
  // Below `break` the run fails: 80% for changed files on L1 and for the full run on L2/L3.
  thresholds: { high: 90, low: 80, break: 80 },
  reporters: ['clear-text', 'progress', 'html', 'json'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
  clearTextReporter: { allowEmojis: false, logTests: false },
  // Stryker rewrites `tsconfigFile` with the TypeScript JS API, which TypeScript 7 does not ship. Runs start at
  // the repository root, which has no tsconfig.json (only tsconfig.base.json), so the rewrite is skipped. Adding
  // a root tsconfig.json requires a decision: a TypeScript 5 dev dependency for Stryker, or inPlace runs.
  tsconfigFile: 'tsconfig.json',
  incremental: false,
  tempDirName: '.stryker-tmp',
  cleanTempDir: 'always',
};
