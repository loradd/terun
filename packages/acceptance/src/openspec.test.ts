// SPDX-License-Identifier: AGPL-3.0-only
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { collectScenarios, collectSpecs, openspec, type OpenSpecRunner } from './openspec.ts';
import { requirementKey } from './scenario.ts';

const steps = (n: number) => `- **GIVEN** a fictional user "E${n}"\n- **THEN** it works\n- **TAGS** @app`;
const req = (name: string, ids: string[]) => ({
  name,
  scenarios: ids.map((id, i) => ({ name: `${id} Scenario ${id}`, rawText: steps(i + 1) })),
});

/** A fake OpenSpec CLI: answers from a table keyed by the joined arguments, and records the calls. */
function fake(table: Record<string, unknown>): OpenSpecRunner & { calls: string[] } {
  const calls: string[] = [];
  const run = (root: string, args: readonly string[]) => {
    calls.push(`${root}: ${args.join(' ')}`);
    const answer = table[args.join(' ')];
    if (answer === undefined) throw new Error(`unexpected call: ${args.join(' ')}`);
    return answer;
  };
  return Object.assign(run, { calls });
}

const base = {
  'list --specs': { specs: [{ id: 'trips' }, { name: 'leave' }] },
  'show trips --type spec': { requirements: [req('Plan a trip', ['TR-001']), req('Cancel a trip', ['TR-002'])] },
  'show leave --type spec': { requirements: [req('Request leave', ['LV-001'])] },
};

describe('collectScenarios', () => {
  it('reads main specs (by id or name) through the runner, in the given root', () => {
    const run = fake({ ...base, list: { changes: [] } });
    const scenarios = collectScenarios('/fictional/root', run);
    expect(scenarios.map((s) => `${s.capability}/${s.requirement}/${s.id}`)).toEqual([
      'trips/Plan a trip/TR-001',
      'trips/Cancel a trip/TR-002',
      'leave/Request leave/LV-001',
    ]);
    expect(scenarios[0]?.steps[0]).toEqual({ keyword: 'Given', text: 'a fictional user "E1"' });
    expect(run.calls).toEqual([
      '/fictional/root: list --specs',
      '/fictional/root: show trips --type spec',
      '/fictional/root: show leave --type spec',
      '/fictional/root: list',
    ]);
  });

  it('applies the deltas of active changes: added, modified and removed requirements', () => {
    const run = fake({
      ...base,
      list: { changes: [{ name: 'c1' }] },
      'show c1 --type change': {
        deltas: [
          { spec: 'trips', operation: 'ADDED', requirement: req('Share a trip', ['TR-003']) },
          { spec: 'trips', operation: 'MODIFIED', requirement: req('Plan a trip', ['TR-001', 'TR-004']) },
          { spec: 'leave', operation: 'REMOVED', requirement: req('Request leave', ['LV-002']) },
          { spec: 'oncall', operation: 'ADDED', requirement: { name: 'No scenarios yet' } },
        ],
      },
    });
    expect(collectScenarios('/r', run).map((s) => s.id)).toEqual(['TR-001', 'TR-004', 'TR-002', 'TR-003']);
    // Every delta, removed requirements included, with its change; main specs alone have none.
    const deltas = collectSpecs('/r', run).changeDeltas;
    expect(deltas.map((d) => d.requirement)).toEqual([
      requirementKey('trips', 'Share a trip'),
      requirementKey('trips', 'Plan a trip'),
      requirementKey('leave', 'Request leave'),
      requirementKey('oncall', 'No scenarios yet'),
    ]);
    expect(JSON.parse(deltas[2]?.text ?? '')).toEqual(['c1', 'leave', 'REMOVED', req('Request leave', ['LV-002'])]);
    expect(deltas.map((d) => d.scenarioIds)).toEqual([['TR-003'], ['TR-001', 'TR-004'], ['LV-002'], []]);
    expect(deltas.map((d) => `${d.change} ${d.operation} ${d.capability}`)).toEqual([
      'c1 ADDED trips',
      'c1 MODIFIED trips',
      'c1 REMOVED leave',
      'c1 ADDED oncall',
    ]);
    expect(collectSpecs('/r', fake({ ...base, list: { changes: [] } })).changeDeltas).toEqual([]);
  });

  it('applies changes by name, not in the order the CLI lists them, so the last name wins', () => {
    const run = fake({
      ...base,
      list: { changes: [{ name: 'b-later' }, { name: 'a-first' }] },
      'show a-first --type change': { deltas: [{ spec: 'trips', operation: 'MODIFIED', requirement: req('Plan a trip', ['TR-005']) }] },
      'show b-later --type change': { deltas: [{ spec: 'trips', operation: 'MODIFIED', requirement: req('Plan a trip', ['TR-006']) }] },
    });
    expect(collectScenarios('/r', run).map((s) => s.id)).toEqual(['TR-006', 'TR-002', 'LV-001']);
  });

  it('tolerates missing lists in the CLI output', () => {
    expect(collectScenarios('/r', fake({ 'list --specs': {}, list: {} }))).toEqual([]);
    expect(collectScenarios('/r', fake({ 'list --specs': { specs: 'x' }, list: { changes: 7 } }))).toEqual([]);
  });

  it('fails loudly on RENAMED deltas and on deltas without a requirement', () => {
    const change = (delta: unknown) =>
      fake({ 'list --specs': { specs: [] }, list: { changes: [{ name: 'c1' }] }, 'show c1 --type change': { deltas: [delta] } });
    expect(() => collectScenarios('/r', change({ spec: 'trips', operation: 'RENAMED', requirement: { name: 'x' } }))).toThrow(
      'acceptance: RENAMED deltas are not supported yet (trips); extend openspec.ts first.',
    );
    expect(() => collectScenarios('/r', change({ spec: 'trips', operation: 'ADDED' }))).toThrow(
      'acceptance: unexpected OpenSpec delta without requirement in trips (ADDED).',
    );
    expect(() => collectScenarios('/r', change({ spec: 'trips', operation: 'ADDED', requirement: {} }))).toThrow(
      'without requirement',
    );
  });
});

describe('openspec', () => {
  it('runs the repository CLI with --json and parses its output', () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
    const out = openspec(root, ['list', '--specs']) as { specs?: unknown };
    expect(Array.isArray(out.specs)).toBe(true);
  });
});
