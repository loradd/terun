// SPDX-License-Identifier: AGPL-3.0-only
// Usage: node src/generate.ts [--check]
// Validates every OpenSpec scenario and writes one Gherkin feature per capability to features/generated/.
// With --check it only validates. Exit code 1 when any scenario breaks the rules.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectScenarios } from './openspec.ts';
import { toFeature, validate, type Scenario } from './scenario.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..', '..');
const outDir = path.resolve(here, '..', 'features', 'generated');
const checkOnly = process.argv.includes('--check');

const scenarios = collectScenarios(root);
const errors = validate(scenarios);
if (errors.length > 0) {
  console.error(`acceptance: ${errors.length} scenario problem(s):\n- ${errors.join('\n- ')}`);
  process.exit(1);
}

const byCapability = new Map<string, Scenario[]>();
for (const s of scenarios) byCapability.set(s.capability, [...(byCapability.get(s.capability) ?? []), s]);

if (!checkOnly) {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const [capability, list] of byCapability) {
    writeFileSync(path.join(outDir, `${capability}.feature`), toFeature(capability, list));
  }
}
console.log(
  `acceptance: ${scenarios.length} scenarios in ${byCapability.size} capabilities are valid` +
    (checkOnly ? '.' : `; features written to ${path.relative(root, outDir)}.`),
);
