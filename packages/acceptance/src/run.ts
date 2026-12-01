// SPDX-License-Identifier: AGPL-3.0-only
// Runs generated features with Cucumber (adapter: the rest of the package does not import Cucumber).
// - checkFeatures: every generated feature must be valid Gherkin (dry run, steps not required).
// - runImplemented: scenarios listed as implemented must pass, and undefined steps fail (SA-004).
// Step modules are loaded ONCE per runner and reused: Node caches ES modules, so importing them again in a second
// run of the same process would register no steps and every step would look undefined.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Writable } from 'node:stream';
import { loadConfiguration, loadSupport, runCucumber } from '@cucumber/cucumber/api';

export interface RunInput {
  /** Directory with .feature files. */
  readonly features: string;
  /** Directory with step definition modules (*.steps.ts, *.steps.mjs). */
  readonly support: string;
}

export interface RunResult {
  readonly success: boolean;
  readonly output: string;
}

export interface Runner {
  checkFeatures(): Promise<RunResult>;
  runImplemented(ids: readonly string[]): Promise<RunResult>;
}

const ID = /^[A-Z][A-Z0-9]*-\d{3,}$/;

function capture() {
  let output = '';
  const sink = new Writable({
    write(chunk: Buffer | string, _encoding, done) {
      output += chunk.toString();
      done();
    },
  });
  return { sink, read: () => output };
}

/** Scenario ids declared as tags in the feature files. */
function knownIds(features: string): Set<string> {
  const ids = new Set<string>();
  const files = readdirSync(features, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.feature'));
  for (const file of files) {
    for (const m of readFileSync(path.join(features, file), 'utf8').matchAll(/@([A-Z][A-Z0-9]*-\d{3,})\b/g)) {
      if (m[1]) ids.add(m[1]);
    }
  }
  return ids;
}

export async function createRunner(input: RunInput): Promise<Runner> {
  const provided = {
    paths: [`${input.features}/**/*.feature`],
    import: [`${input.support}/**/*.steps.{mjs,ts}`],
    format: ['summary'],
  };
  const base = { cwd: input.support, env: {} };
  const { runConfiguration } = await loadConfiguration({ file: false, provided }, base);
  const library = await loadSupport(runConfiguration, base);

  async function run(options: { tags?: string; dryRun: boolean; strict: boolean }): Promise<RunResult> {
    const { sink, read } = capture();
    const environment = { ...base, stdout: sink, stderr: sink };
    try {
      const { runConfiguration: config } = await loadConfiguration(
        {
          file: false,
          provided: {
            ...provided,
            dryRun: options.dryRun,
            strict: options.strict,
            ...(options.tags ? { tags: options.tags } : {}),
          },
        },
        environment,
      );
      const { success } = await runCucumber({ ...config, support: library }, environment);
      return { success, output: read() };
    } catch (error) {
      return { success: false, output: `${read()}\n${String(error)}` };
    }
  }

  return {
    checkFeatures: () => run({ dryRun: true, strict: false }),
    async runImplemented(ids) {
      if (ids.length === 0) return { success: true, output: 'acceptance: no scenario is marked as implemented yet.' };
      const malformed = ids.filter((id) => !ID.test(id));
      if (malformed.length > 0) {
        return { success: false, output: `acceptance: malformed scenario id(s): ${malformed.join(', ')}` };
      }
      const duplicates = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
      if (duplicates.length > 0) {
        return { success: false, output: `acceptance: duplicate scenario id(s): ${duplicates.join(', ')}` };
      }
      const known = knownIds(input.features);
      const unknown = ids.filter((id) => !known.has(id));
      if (unknown.length > 0) {
        return { success: false, output: `acceptance: unknown scenario id(s): ${unknown.join(', ')}` };
      }
      return run({ dryRun: false, strict: true, tags: ids.map((id) => `@${id}`).join(' or ') });
    },
  };
}

export type Implemented = { readonly ok: true; readonly ids: string[] } | { readonly ok: false; readonly error: string };

/** Parses implemented.json; never throws. */
export function readImplemented(text: string): Implemented {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'not valid JSON' };
  }
  const ids = (data as { scenarios?: unknown } | null)?.scenarios;
  if (!Array.isArray(ids) || !ids.every((id): id is string => typeof id === 'string')) {
    return { ok: false, error: '"scenarios" must be an array of strings' };
  }
  return { ok: true, ids };
}

export async function checkFeatures(input: RunInput): Promise<RunResult> {
  return (await createRunner(input)).checkFeatures();
}

export async function runImplemented(input: RunInput & { readonly ids: readonly string[] }): Promise<RunResult> {
  return (await createRunner(input)).runImplemented(input.ids);
}
