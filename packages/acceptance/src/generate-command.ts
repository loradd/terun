// SPDX-License-Identifier: AGPL-3.0-only
// The generate command, independent of where scenarios come from and where features go (testable).
// Validates every scenario and, unless `checkOnly`, writes one Gherkin feature per capability to `outDir`.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { collectScenarios } from './openspec.ts';
import { toFeature, validate, type Scenario } from './scenario.ts';

/** `node src/generate.ts [--check]`: the repository root and the output folder derive from the `src` folder. */
export function generateCommand(
  argv: readonly string[],
  srcDir: string,
  collect: (root: string) => readonly Scenario[] = collectScenarios,
): { code: number; output: string } {
  const root = path.resolve(srcDir, '..', '..', '..');
  return generateFeatures({
    scenarios: collect(root),
    outDir: path.resolve(srcDir, '..', 'features', 'generated'),
    checkOnly: argv.includes('--check'),
    root,
  });
}

export function generateFeatures(input: {
  readonly scenarios: readonly Scenario[];
  readonly outDir: string;
  readonly checkOnly: boolean;
  readonly root: string;
}): { code: number; output: string } {
  const { scenarios, outDir, checkOnly, root } = input;
  const errors = validate(scenarios);
  if (errors.length > 0) {
    return { code: 1, output: `acceptance: ${errors.length} scenario problem(s):\n- ${errors.join('\n- ')}` };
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
  return {
    code: 0,
    output:
      `acceptance: ${scenarios.length} scenarios in ${byCapability.size} capabilities are valid` +
      (checkOnly ? '.' : `; features written to ${path.relative(root, outDir)}.`),
  };
}
