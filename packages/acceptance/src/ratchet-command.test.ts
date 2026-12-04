// SPDX-License-Identifier: AGPL-3.0-only
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { ratchetCommand } from './ratchet-command.ts';
import { parseScenario, type Scenario } from './scenario.ts';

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

describe('ratchetCommand', () => {
  it('passes and says how many ids the target branch lists', () => {
    const targetRoot = checkout('{"scenarios": ["ER-001", "ER-002"]}');
    const pullRequestRoot = checkout('{"scenarios": ["ER-001", "ER-002", "ER-003"]}');
    const collect = () => [scenario('ER-001', 'done'), scenario('ER-002', 'done')];
    expect(ratchetCommand({ targetRoot, pullRequestRoot, collect })).toEqual({
      code: 0,
      output: 'ratchet: no implemented scenario was removed (2 listed on the target branch).',
    });
  });

  it('SA-011 fails naming the removed ids and how to fix it', () => {
    const targetRoot = checkout('{"scenarios": ["ER-001", "ER-002"]}');
    const pullRequestRoot = checkout('{"scenarios": []}');
    const { code, output } = ratchetCommand({ targetRoot, pullRequestRoot, collect: () => [scenario('ER-001', 'done'), scenario('ER-002', 'done')] });
    expect(code).toBe(1);
    expect(output).toBe(
      'ratchet: removed from implemented.json without modifying the scenario in a change: ER-001, ER-002.\n' +
        'Restore the ids, or change the scenario text in a change in this pull request (SA-011, SA-012).',
    );
  });

  it('SA-012 reads the scenarios of each checkout separately', () => {
    const targetRoot = checkout('{"scenarios": ["ER-001"]}');
    const pullRequestRoot = checkout('{"scenarios": []}');
    const collect = (root: string) => [scenario('ER-001', root === targetRoot ? 'done' : 'changed')];
    expect(ratchetCommand({ targetRoot, pullRequestRoot, collect }).code).toBe(0);
  });

  it.each([
    ['target branch', '{}', '{"scenarios": []}'],
    ['pull request', '{"scenarios": []}', 'not json'],
  ])('fails naming the file when the implemented list of the %s is malformed', (_side, target, pullRequest) => {
    const targetRoot = checkout(target);
    const pullRequestRoot = checkout(pullRequest);
    const bad = _side === 'target branch' ? targetRoot : pullRequestRoot;
    const { code, output } = ratchetCommand({ targetRoot, pullRequestRoot, collect: () => [] });
    expect(code).toBe(1);
    expect(output).toMatch(new RegExp(`^ratchet: ${bad.replaceAll('\\', '\\\\')}/packages/acceptance/implemented\\.json: `));
  });

  it('reads a target checkout without node_modules through the OpenSpec CLI of the pull request', () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
    const targetRoot = checkout('{"scenarios": ["SA-011"]}');
    cpSync(path.join(root, 'openspec'), path.join(targetRoot, 'openspec'), { recursive: true });
    const { code, output } = ratchetCommand({ targetRoot, pullRequestRoot: root });
    expect(output).toBe('ratchet: no implemented scenario was removed (1 listed on the target branch).');
    expect(code).toBe(0);
  });
});
