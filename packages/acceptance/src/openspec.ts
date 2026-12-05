// SPDX-License-Identifier: AGPL-3.0-only
// Reads scenarios through the OpenSpec CLI (its parser is the source of truth for the spec format).
// Main specs give the accepted behaviour; active changes add, modify or remove requirements on top.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { parseScenario, requirementKey, type ChangeDelta, type Scenario } from './scenario.ts';

interface RawScenario {
  readonly name: string;
  readonly rawText: string;
}
interface RawRequirement {
  readonly name: string;
  readonly scenarios?: readonly RawScenario[];
}

/** Runs the OpenSpec CLI with `--json` in `root` and returns the parsed output. */
export type OpenSpecRunner = (root: string, args: readonly string[]) => unknown;

/** `binRoot` holds the installed CLI; it differs from `root` when reading a checkout without node_modules. */
export function openspec(root: string, args: readonly string[], binRoot: string = root): unknown {
  const bin = path.join(binRoot, 'node_modules', '.bin', 'openspec');
  const out = execFileSync(bin, [...args, '--json'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, OPENSPEC_TELEMETRY: '0' },
  });
  return JSON.parse(out) as unknown;
}

const asArray = (v: unknown): readonly Record<string, unknown>[] =>
  Array.isArray(v) ? (v as Record<string, unknown>[]) : [];
const asString = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Every scenario of the main specs and of the active changes, keyed by capability and requirement. */
export function collectScenarios(root: string, run: OpenSpecRunner = openspec): Scenario[] {
  return collectSpecs(root, run).scenarios;
}

/** The scenarios, plus every delta of the active changes. */
export function collectSpecs(
  root: string,
  run: OpenSpecRunner = openspec,
): { scenarios: Scenario[]; changeDeltas: ChangeDelta[] } {
  const requirements = new Map<string, { capability: string; requirement: RawRequirement }>();
  const changeDeltas: ChangeDelta[] = [];

  const specs = run(root, ['list', '--specs']) as { specs?: unknown };
  for (const spec of asArray(specs.specs)) {
    const id = asString(spec['id']) || asString(spec['name']);
    const shown = run(root, ['show', id, '--type', 'spec']) as { requirements?: unknown };
    for (const r of asArray(shown.requirements)) {
      const requirement = r as unknown as RawRequirement;
      requirements.set(requirementKey(id, requirement.name), { capability: id, requirement });
    }
  }

  const changes = run(root, ['list']) as { changes?: unknown };
  // The CLI lists changes by file time; apply them by name instead, so that every checkout reads the same specs.
  const names = asArray(changes.changes)
    .map((change) => asString(change['name']))
    .sort();
  for (const name of names) {
    const shown = run(root, ['show', name, '--type', 'change']) as { deltas?: unknown };
    for (const delta of asArray(shown.deltas)) {
      const capability = asString(delta['spec']);
      const operation = asString(delta['operation']);
      const requirement = delta['requirement'] as RawRequirement | undefined;
      // Fail loudly rather than silently losing scenarios when the CLI output is not what we expect.
      if (operation === 'RENAMED') {
        throw new Error(`acceptance: RENAMED deltas are not supported yet (${capability}); extend openspec.ts first.`);
      }
      if (!requirement?.name) {
        throw new Error(`acceptance: unexpected OpenSpec delta without requirement in ${capability} (${operation}).`);
      }
      const k = requirementKey(capability, requirement.name);
      const text = JSON.stringify([name, capability, operation, requirement]);
      const scenarioIds = (requirement.scenarios ?? []).flatMap((raw) => parseScenario(capability, requirement.name, raw).id ?? []);
      changeDeltas.push({ change: name, operation, capability, requirement: k, text, scenarioIds });
      if (operation === 'REMOVED') requirements.delete(k);
      else requirements.set(k, { capability, requirement });
    }
  }

  const scenarios = [...requirements.values()].flatMap(({ capability, requirement }) =>
    (requirement.scenarios ?? []).map((s) => parseScenario(capability, requirement.name, s)),
  );
  return { scenarios, changeDeltas };
}
