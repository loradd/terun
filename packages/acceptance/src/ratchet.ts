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
  // Requirements touched by a delta that this pull request adds or edits: a delta already on the target branch
  // (another change that touches the same requirement) justifies nothing.
  const before = new Set(target.changeDeltas.map((d) => d.text));
  const edited = pullRequest.changeDeltas.filter((d) => !before.has(d.text));
  const inChanges = new Set(edited.map((d) => d.requirement));
  // A scenario that keeps its id under a renamed (or another) requirement of an edited delta of the same capability
  // counts as changed there; ids are unique only per capability, so another capability's id justifies nothing.
  const idsInChanges = new Set(edited.flatMap((d) => d.scenarioIds.map((id) => JSON.stringify([d.capability, id]))));
  const after = new Set(pullRequest.scenarios.map(fingerprint));
  // A scenario is changed in a change when its text is gone from the pull request and a new or edited delta touches
  // its requirement or holds its id: an edit outside a change, a deleted change folder or an archive without sync
  // justify nothing.
  const changedInChange = (s: Scenario) =>
    !after.has(fingerprint(s)) &&
    (inChanges.has(requirementKey(s.capability, s.requirement)) || idsInChanges.has(JSON.stringify([s.capability, s.id])));
  const removed = [...new Set(target.implemented)].filter(
    (id) => !listed.has(id) && !target.scenarios.some((s) => s.id === id && changedInChange(s)),
  );
  return removed.length === 0 ? { ok: true } : { ok: false, removed };
}
