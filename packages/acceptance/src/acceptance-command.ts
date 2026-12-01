// SPDX-License-Identifier: AGPL-3.0-only
// The acceptance command, independent of where features, steps and implemented.json live (testable).
// 1. Every generated feature must be valid Gherkin for Cucumber.
// 2. Scenarios listed in implemented.json must pass; an undefined step fails the run (SA-004).
import { readFileSync } from 'node:fs';
import { createRunner, readImplemented, type RunInput } from './run.ts';

export async function acceptance(
  input: RunInput & { readonly implementedFile: string },
): Promise<{ code: number; output: string }> {
  const implemented = readImplemented(readFileSync(input.implementedFile, 'utf8'));
  if (!implemented.ok) {
    return { code: 1, output: `acceptance: ${input.implementedFile}: ${implemented.error}` };
  }
  // One runner: step modules are loaded once and reused by both runs.
  const runner = await createRunner(input);
  const parsed = await runner.checkFeatures();
  if (!parsed.success) {
    return { code: 1, output: `acceptance: generated features are not valid Gherkin:\n${parsed.output}` };
  }
  const result = await runner.runImplemented(implemented.ids);
  if (!result.success) return { code: 1, output: `acceptance: implemented scenarios failed:\n${result.output}` };
  return {
    code: 0,
    output: `acceptance: features parse; ${implemented.ids.length} implemented scenario(s) pass.\n${result.output}`.trim(),
  };
}
