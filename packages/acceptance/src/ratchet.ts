// SPDX-License-Identifier: AGPL-3.0-only
// Ratchet for implemented.json (capability spec-driven-acceptance, SA-011, SA-012): pure function.
// An id listed on the target branch may leave the list only when the same pull request modifies or removes
// that scenario's text, or renames its requirement; it is listed again once the new behaviour passes.
import type { Scenario } from './scenario.ts';

export interface RatchetSide {
  readonly implemented: readonly string[];
  readonly scenarios: readonly Scenario[];
}

export type RatchetResult = { readonly ok: true } | { readonly ok: false; readonly removed: readonly string[] };

/** Everything that makes a scenario "the same behaviour": where it lives, its title, steps and tags. */
const fingerprint = (s: Scenario): string =>
  JSON.stringify([s.capability, s.requirement, s.title, s.steps, s.tags]);

export function checkRatchet(target: RatchetSide, pullRequest: RatchetSide): RatchetResult {
  const listed = new Set(pullRequest.implemented);
  const before = new Map(target.scenarios.map((s) => [s.id, fingerprint(s)]));
  const after = new Map(pullRequest.scenarios.map((s) => [s.id, fingerprint(s)]));
  const removed = target.implemented.filter((id) => {
    if (listed.has(id)) return false;
    const old = before.get(id);
    // An id without a scenario on the target branch cannot be justified by a change to its text.
    return old === undefined || after.get(id) === old;
  });
  return removed.length === 0 ? { ok: true } : { ok: false, removed };
}
