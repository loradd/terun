// SPDX-License-Identifier: AGPL-3.0-only
// Ratchet for implemented.json (capability spec-driven-acceptance, SA-011, SA-012): pure function.
// An id listed on the target branch may leave the list only when the same pull request modifies or removes
// that scenario's text in a change; it is listed again once the new behaviour passes.
import { requirementKey, type ChangeDelta, type Scenario } from './scenario.ts';

export interface RatchetSide {
  readonly implemented: readonly string[];
  readonly scenarios: readonly Scenario[];
  /** Every delta of the active changes (see `collectSpecs`). */
  readonly changeDeltas: readonly ChangeDelta[];
}

export type RatchetResult = { readonly ok: true } | { readonly ok: false; readonly removed: readonly string[] };

/** Everything that makes a scenario "the same behaviour": its id, where it lives, its title, steps and tags. */
const fingerprint = (s: Scenario): string =>
  JSON.stringify([s.id, s.capability, s.requirement, s.title, s.steps, s.tags]);

export function checkRatchet(target: RatchetSide, pullRequest: RatchetSide): RatchetResult {
  const listed = new Set(pullRequest.implemented);
  const after = new Set(pullRequest.scenarios.map(fingerprint));
  // Only a delta that this pull request adds or edits can justify a removal; one already on the target does not.
  const before = new Set(target.changeDeltas.map((d) => d.text));
  const edited = pullRequest.changeDeltas.filter((d) => !before.has(d.text));
  const deltasOf = (deltas: readonly ChangeDelta[], s: Scenario) =>
    deltas.filter((d) => d.requirement === requirementKey(s.capability, s.requirement));

  /** The scenario's text is gone from the pull request, and a new or edited delta of its capability... */
  const changedInChange = (s: Scenario, id: string): boolean => {
    if (after.has(fingerprint(s))) return false;
    // ...rewrites it under the same id (steps, title, tags, or a renamed or other requirement),
    if (edited.some((d) => d.capability === s.capability && d.scenarioIds.includes(id))) return true;
    // ...removes its requirement,
    const touching = deltasOf(edited, s);
    if (touching.some((d) => d.operation === 'REMOVED')) return true;
    // ...or drops it from its requirement: in the change that held it on the target, or in another change while
    // that one is still there (an omitted scenario in a MODIFIED delta is removed). Deleting the holding change, or
    // archiving it without sync, justifies nothing, even when another delta on the requirement is edited.
    const holding = deltasOf(target.changeDeltas, s).filter((d) => d.scenarioIds.includes(id));
    const holders = new Set(holding.map((d) => d.change));
    const kept = new Set(deltasOf(pullRequest.changeDeltas, s).map((d) => d.change));
    const holdersKept = [...holders].every((change) => kept.has(change));
    return touching.some((d) => holders.has(d.change) || (d.operation === 'MODIFIED' && holdersKept));
  };

  const removed = [...new Set(target.implemented)].filter(
    (id) => !listed.has(id) && !target.scenarios.some((s) => s.id === id && changedInChange(s, id)),
  );
  return removed.length === 0 ? { ok: true } : { ok: false, removed };
}
