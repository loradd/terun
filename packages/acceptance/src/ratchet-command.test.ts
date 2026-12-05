// SPDX-License-Identifier: AGPL-3.0-only
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { ratchetCommand, ratchetFromArgs } from './ratchet-command.ts';
import { parseScenario, requirementKey, type Scenario } from './scenario.ts';

// One unique folder per test file and process: test files and mutation workers run in parallel.
const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.test-tmp');
mkdirSync(base, { recursive: true });
const scratch = mkdtempSync(path.join(base, 'ratchet-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const checkout = (implemented: string): string => {
  const root = mkdtempSync(path.join(scratch, 'root-'));
  mkdirSync(path.join(root, 'packages', 'acceptance'), { recursive: true });
  writeFileSync(path.join(root, 'packages', 'acceptance', 'implemented.json'), implemented);
  return root;
};
const scenario = (id: string, outcome: string): Scenario =>
  parseScenario('expense-reports', 'Submit a report', {
    name: `${id} Submit a complete report`,
    rawText: `- **GIVEN** a draft report\n- **WHEN** it is submitted\n- **THEN** ${outcome}\n- **TAGS** @app`,
  });

/** One change holds the requirement: its delta text follows the scenarios, as the CLI output does. */
const specs = (...scenarios: Scenario[]) => ({
  scenarios,
  changeDeltas: [
    {
      change: 'c1',
      operation: 'ADDED',
      capability: 'expense-reports',
      requirement: requirementKey('expense-reports', 'Submit a report'),
      text: JSON.stringify(scenarios),
      scenarioIds: scenarios.flatMap((s) => s.id ?? []),
    },
  ],
});

describe('ratchetCommand', () => {
  it('passes and says how many ids the target branch lists', () => {
    const targetRoot = checkout('{"scenarios": ["ER-001", "ER-002"]}');
    const pullRequestRoot = checkout('{"scenarios": ["ER-001", "ER-002", "ER-003"]}');
    const collect = () => specs(scenario('ER-001', 'done'), scenario('ER-002', 'done'));
    expect(ratchetCommand({ targetRoot, pullRequestRoot, binRoot: targetRoot, collect })).toEqual({
      code: 0,
      output: 'ratchet: no implemented scenario was removed (2 listed on the target branch).',
    });
  });

  it('SA-011 fails naming the removed ids and how to fix it', () => {
    const targetRoot = checkout('{"scenarios": ["ER-001", "ER-002"]}');
    const pullRequestRoot = checkout('{"scenarios": []}');
    const collect = () => specs(scenario('ER-001', 'done'), scenario('ER-002', 'done'));
    expect(ratchetCommand({ targetRoot, pullRequestRoot, binRoot: targetRoot, collect }).output).toBe(
      'ratchet: removed from implemented.json without modifying the scenario in a change: ER-001, ER-002.\n' +
        'Restore the ids, or change the scenario text in a change in this pull request (SA-011, SA-012).',
    );
  });

  it.each([
    ['target branch', '{}', '{"scenarios": []}'],
    ['pull request', '{"scenarios": []}', 'not json'],
  ])('fails naming the file when the implemented list of the %s is malformed', (_side, target, pullRequest) => {
    const targetRoot = checkout(target);
    const pullRequestRoot = checkout(pullRequest);
    const bad = _side === 'target branch' ? targetRoot : pullRequestRoot;
    const { code, output } = ratchetCommand({ targetRoot, pullRequestRoot, binRoot: targetRoot, collect: () => specs() });
    expect(code).toBe(1);
    expect(output).toMatch(new RegExp(`^ratchet: ${bad.replaceAll('\\', '\\\\')}/packages/acceptance/implemented\\.json: `));
  });

  it('fails with a message, not a stack trace, when a checkout or its specs cannot be read', () => {
    const pullRequestRoot = checkout('{"scenarios": []}');
    const missing = path.join(scratch, 'missing');
    const unreadable = ratchetCommand({ targetRoot: missing, pullRequestRoot, binRoot: missing, collect: () => specs() });
    expect(unreadable.code).toBe(1);
    expect(unreadable.output).toMatch(/^ratchet: ENOENT: .*missing.*implemented\.json'$/);
    const failing = () => {
      throw new Error('RENAMED deltas are not supported yet (trips); extend openspec.ts first.');
    };
    expect(ratchetCommand({ targetRoot: pullRequestRoot, pullRequestRoot, binRoot: missing, collect: failing })).toEqual({
      code: 1,
      output: 'ratchet: RENAMED deltas are not supported yet (trips); extend openspec.ts first.',
    });
  });

  it('reads two checkouts without node_modules through the OpenSpec CLI of the bin root', () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
    const copy = (implemented: string) => {
      const dir = checkout(implemented);
      cpSync(path.join(root, 'openspec'), path.join(dir, 'openspec'), { recursive: true });
      return dir;
    };
    const targetRoot = copy('{"scenarios": ["SA-011"]}');
    const pullRequestRoot = copy('{"scenarios": ["SA-011", "SA-012"]}');
    expect(ratchetCommand({ targetRoot, pullRequestRoot, binRoot: root })).toEqual({
      code: 0,
      output: 'ratchet: no implemented scenario was removed (1 listed on the target branch).',
    });
  });

  it('fails when the pull request deletes the change that holds the scenario, even if another change touches it', () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
    // A fictional second change, applied first by name, that modifies the same requirement without the scenario.
    const other = (dir: string) => {
      const change = path.join(dir, 'openspec', 'changes', 'aa-other', 'specs', 'spec-driven-acceptance');
      mkdirSync(change, { recursive: true });
      writeFileSync(path.join(dir, 'openspec', 'changes', 'aa-other', 'proposal.md'), '# Proposal\n\n## Why\nA fictional change used by a test.\n\n## What Changes\n- Nothing real.\n');
      writeFileSync(
        path.join(change, 'spec.md'),
        '## MODIFIED Requirements\n\n### Requirement: The implemented list only grows\nAn id SHALL NOT be removed.\n\n' +
          '#### Scenario: SA-099 A fictional scenario\n- **GIVEN** a list\n- **THEN** it grows\n- **TAGS** @app\n',
      );
    };
    const copy = (implemented: string) => {
      const dir = checkout(implemented);
      cpSync(path.join(root, 'openspec'), path.join(dir, 'openspec'), { recursive: true });
      other(dir);
      return dir;
    };
    const targetRoot = copy('{"scenarios": ["SA-011"]}');
    const pullRequestRoot = copy('{"scenarios": []}');
    rmSync(path.join(pullRequestRoot, 'openspec', 'changes', 'establish-engineering-foundation'), { recursive: true });
    expect(ratchetCommand({ targetRoot, pullRequestRoot, binRoot: root }).output).toMatch(/without modifying .*: SA-011\./);
  });
});

describe('ratchetFromArgs', () => {
  const usage = { code: 2, output: 'ratchet: usage: check-ratchet --target <checkout> --pull-request <checkout>' };

  it.each([[[]], [['--target', 'a']], [['--pull-request', 'b']], [['--target', 'a', '--pull-request', 'b', '--force']]])(
    'explains the usage: %j',
    (args) => {
      expect(ratchetFromArgs(args, scratch, scratch, () => specs())).toEqual(usage);
    },
  );

  it('SA-012 resolves both checkouts from the starting directory and reads each one separately', () => {
    const targetRoot = checkout('{"scenarios": ["ER-001"]}');
    const pullRequestRoot = checkout('{"scenarios": []}');
    const collect = (root: string) => specs(scenario('ER-001', root === targetRoot ? 'done' : 'changed'));
    const args = ['--target', path.basename(targetRoot), '--pull-request', path.basename(pullRequestRoot)];
    expect(ratchetFromArgs(args, scratch, scratch, collect).code).toBe(0);
  });
});
