// SPDX-License-Identifier: AGPL-3.0-only
// Ratchet for implemented.json (capability spec-driven-acceptance, SA-011, SA-012): pure function.
// An id listed on the target branch may leave the list only when the same pull request modifies or removes
// that scenario's text in a change; it is listed again once the new behaviour passes.
import { requirementKey, type Scenario } from './scenario.ts';

export interface RatchetSide {
  readonly implemented: readonly string[];
  readonly scenarios: readonly Scenario[];
  /** Requirements (`requirementKey`) that a delta of an active change adds, modifies or removes. */
  readonly requirementsInChanges: readonly string[];
}

export type RatchetResult = { readonly ok: true } | { readonly ok: false; readonly removed: readonly string[] };

/** Everything that makes a scenario "the same behaviour": its id, where it lives, its title, steps and tags. */
const fingerprint = (s: Scenario): string =>
  JSON.stringify([s.id, s.capability, s.requirement, s.title, s.steps, s.tags]);

export function checkRatchet(target: RatchetSide, pullRequest: RatchetSide): RatchetResult {
  const listed = new Set(pullRequest.implemented);
  const inChanges = new Set(pullRequest.requirementsInChanges);
  const after = new Set(pullRequest.scenarios.map(fingerprint));
  // A scenario is changed in a change when its text is gone from the pull request and a delta of an active change
  // touches its requirement there: an edit outside a change, a deleted change folder or an archive without sync
  // justify nothing.
  const changedInChange = (s: Scenario) =>
    !after.has(fingerprint(s)) && inChanges.has(requirementKey(s.capability, s.requirement));
  const removed = [...new Set(target.implemented)].filter(
    (id) => !listed.has(id) && !target.scenarios.some((s) => s.id === id && changedInChange(s)),
  );
  return removed.length === 0 ? { ok: true } : { ok: false, removed };
}
