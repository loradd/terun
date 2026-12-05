// SPDX-License-Identifier: AGPL-3.0-only
// The ratchet command, independent of where the checkouts live (testable).
// Compares implemented.json and the scenarios of the target branch with those of the pull request.
// CI runs this code from the target branch, so a pull request cannot change the rule it is checked by.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { collectSpecs, openspec } from './openspec.ts';
import { checkRatchet, type RatchetSide } from './ratchet.ts';
import { readImplemented } from './run.ts';

const IMPLEMENTED = path.join('packages', 'acceptance', 'implemented.json');

/** Reads the scenarios of a checkout and the requirements its active changes touch. */
export type Collect = (root: string) => Omit<RatchetSide, 'implemented'>;

export function ratchetCommand(input: {
  /** Checkout of the target branch. */
  readonly targetRoot: string;
  /** Checkout of the pull request (ideally its merge ref, so that a stale base cannot hide a removal). */
  readonly pullRequestRoot: string;
  /** Checkout whose installed OpenSpec CLI reads both: the one running this code. */
  readonly binRoot: string;
  readonly collect?: Collect;
}): { code: number; output: string } {
  const collect = input.collect ?? ((root: string) => collectSpecs(root, (r, args) => openspec(r, args, input.binRoot)));
  const side = (root: string): RatchetSide => {
    const file = path.join(root, IMPLEMENTED);
    const list = readImplemented(readFileSync(file, 'utf8'));
    if (!list.ok) throw new Error(`${file}: ${list.error}`);
    return { implemented: list.ids, ...collect(root) };
  };
  let target: RatchetSide;
  let pullRequest: RatchetSide;
  try {
    target = side(input.targetRoot);
    pullRequest = side(input.pullRequestRoot);
  } catch (error) {
    // Unreadable lists, missing checkouts and spec errors (e.g. RENAMED deltas) fail with a message, not a stack.
    return { code: 1, output: `ratchet: ${error instanceof Error ? error.message : String(error)}` };
  }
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

/** `--target <checkout> --pull-request <checkout>`, relative to `cwd`; exit code 2 on a usage error. */
export function ratchetFromArgs(
  args: readonly string[],
  cwd: string,
  binRoot: string,
  collect?: Collect,
): { code: number; output: string } {
  const usage = { code: 2, output: 'ratchet: usage: check-ratchet --target <checkout> --pull-request <checkout>' };
  let values: { target?: string | undefined; 'pull-request'?: string | undefined };
  try {
    ({ values } = parseArgs({ args: [...args], options: { target: { type: 'string' }, 'pull-request': { type: 'string' } } }));
  } catch {
    return usage;
  }
  const { target, 'pull-request': pullRequest } = values;
  if (!target || !pullRequest) return usage;
  return ratchetCommand({
    targetRoot: path.resolve(cwd, target),
    pullRequestRoot: path.resolve(cwd, pullRequest),
    binRoot,
    ...(collect ? { collect } : {}),
  });
}
