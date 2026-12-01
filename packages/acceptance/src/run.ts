// SPDX-License-Identifier: AGPL-3.0-only
// Runs generated features with Cucumber (adapter: the rest of the package does not import Cucumber).
// - checkFeatures: every generated feature must be valid Gherkin (dry run, steps not required).
// - runImplemented: scenarios listed as implemented must pass, and undefined steps fail (SA-004).
import { Writable } from 'node:stream';
import { loadConfiguration, runCucumber } from '@cucumber/cucumber/api';

export interface RunInput {
  /** Directory with .feature files. */
  readonly features: string;
  /** Directory with step definition modules. */
  readonly support: string;
}

export interface RunResult {
  readonly success: boolean;
  readonly output: string;
}

async function run(input: RunInput, options: { tags?: string; dryRun: boolean; strict: boolean }): Promise<RunResult> {
  let output = '';
  const sink = new Writable({
    write(chunk: Buffer | string, _encoding, done) {
      output += chunk.toString();
      done();
    },
  });
  const environment = { cwd: input.support, stdout: sink, stderr: sink, env: {} };
  const { runConfiguration } = await loadConfiguration(
    {
      file: false,
      provided: {
        paths: [`${input.features}/**/*.feature`],
        import: [`${input.support}/**/*.{mjs,ts}`],
        format: ['summary'],
        dryRun: options.dryRun,
        strict: options.strict,
        ...(options.tags ? { tags: options.tags } : {}),
      },
    },
    environment,
  );
  try {
    const { success } = await runCucumber(runConfiguration, environment);
    return { success, output };
  } catch (error) {
    return { success: false, output: `${output}\n${String(error)}` };
  }
}

export function checkFeatures(input: RunInput): Promise<RunResult> {
  return run(input, { dryRun: true, strict: false });
}

export async function runImplemented(input: RunInput & { readonly ids: readonly string[] }): Promise<RunResult> {
  if (input.ids.length === 0) return { success: true, output: 'acceptance: no scenario is marked as implemented yet.' };
  return run(input, { dryRun: false, strict: true, tags: input.ids.map((id) => `@${id}`).join(' or ') });
}
