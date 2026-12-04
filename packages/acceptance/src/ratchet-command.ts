// SPDX-License-Identifier: AGPL-3.0-only
// The ratchet command, independent of where the two checkouts live (testable).
// Compares implemented.json and the scenarios of the target branch with those of the pull request.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { collectScenarios, openspec } from './openspec.ts';
import { checkRatchet, type RatchetSide } from './ratchet.ts';
import { readImplemented } from './run.ts';
import type { Scenario } from './scenario.ts';

const IMPLEMENTED = path.join('packages', 'acceptance', 'implemented.json');

export function ratchetCommand(input: {
  /** Checkout of the target branch (it may have no node_modules). */
  readonly targetRoot: string;
  /** Checkout of the pull request, with dependencies installed. */
  readonly pullRequestRoot: string;
  readonly collect?: (root: string) => readonly Scenario[];
}): { code: number; output: string } {
  const collect =
    input.collect ?? ((root: string) => collectScenarios(root, (r, args) => openspec(r, args, input.pullRequestRoot)));
  const side = (root: string): RatchetSide | string => {
    const file = path.join(root, IMPLEMENTED);
    const list = readImplemented(readFileSync(file, 'utf8'));
    return list.ok ? { implemented: list.ids, scenarios: collect(root) } : `ratchet: ${file}: ${list.error}`;
  };
  const target = side(input.targetRoot);
  if (typeof target === 'string') return { code: 1, output: target };
  const pullRequest = side(input.pullRequestRoot);
  if (typeof pullRequest === 'string') return { code: 1, output: pullRequest };
  const result = checkRatchet(target, pullRequest);
  if (!result.ok) {
    return {
      code: 1,
      output:
        `ratchet: removed from implemented.json without modifying the scenario in a change: ${result.removed.join(', ')}.\n` +
        'Restore the ids, or change the scenario text in a change in this pull request (SA-011, SA-012).',
    };
  }
  return {
    code: 0,
    output: `ratchet: no implemented scenario was removed (${target.implemented.length} listed on the target branch).`,
  };
}
