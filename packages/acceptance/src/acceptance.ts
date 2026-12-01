// SPDX-License-Identifier: AGPL-3.0-only
// Usage: node src/acceptance.ts  (after node src/generate.ts)
// 1. Every generated feature must be valid Gherkin for Cucumber.
// 2. Scenarios listed in implemented.json must pass; an undefined step fails the run (SA-004).
//    The list only grows: a scenario is added when its behaviour is implemented.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkFeatures, runImplemented } from './run.ts';

const pkg = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dirs = { features: path.join(pkg, 'features', 'generated'), support: path.join(pkg, 'steps') };
const implemented = (JSON.parse(readFileSync(path.join(pkg, 'implemented.json'), 'utf8')) as { scenarios: string[] })
  .scenarios;

const parsed = await checkFeatures(dirs);
if (!parsed.success) {
  console.error(`acceptance: generated features are not valid Gherkin:\n${parsed.output}`);
  process.exit(1);
}

const result = await runImplemented({ ...dirs, ids: implemented });
if (!result.success) {
  console.error(`acceptance: implemented scenarios failed:\n${result.output}`);
  process.exit(1);
}
console.log(`acceptance: features parse; ${implemented.length} implemented scenario(s) pass.`);
