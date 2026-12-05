// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from 'vitest';
import { checkRatchet, type RatchetSide } from './ratchet.ts';
import { parseScenario, requirementKey, type ChangeDelta, type Scenario } from './scenario.ts';

const scenario = (
  id: string,
  over: { outcome?: string; requirement?: string; title?: string; tags?: string; capability?: string } = {},
): Scenario =>
  parseScenario(over.capability ?? 'expense-reports', over.requirement ?? 'Submit a report', {
    name: `${id} ${over.title ?? 'Submit a complete report'}`,
    rawText: [
      '- **GIVEN** a draft report of employee "E1"',
      '- **WHEN** "E1" submits the report',
      `- **THEN** ${over.outcome ?? 'the report status is "submitted"'}`,
      `- **TAGS** ${over.tags ?? '@app'}`,
    ].join('\n'),
  });

/** A delta of `change` on a requirement; `version` stands for the rest of its text. */
const delta = (
  change: string,
  operation: string,
  requirement: string,
  scenarioIds: string[],
  { capability = 'expense-reports', version = 'v1' } = {},
): ChangeDelta => ({
  change,
  operation,
  capability,
  requirement: requirementKey(capability, requirement),
  text: JSON.stringify([change, capability, operation, requirement, scenarioIds, version]),
  scenarioIds,
});
const SUBMIT = 'Submit a report';
/** On the target branch, change "c1" adds the requirement with both scenarios. */
const held = delta('c1', 'ADDED', SUBMIT, ['ER-001', 'ER-002']);
const target: RatchetSide = {
  implemented: ['ER-001', 'ER-002'],
  scenarios: [scenario('ER-001'), scenario('ER-002')],
  changeDeltas: [held],
};
const replace = (id: string, next: Scenario | null) =>
  target.scenarios.flatMap((s) => (s.id === id ? (next ? [next] : []) : [s]));
/** The pull request removes `ids` from the list; its scenarios and deltas are given. */
const pr = (ids: string[], scenarios: readonly Scenario[], changeDeltas: readonly ChangeDelta[]): RatchetSide => ({
  implemented: target.implemented.filter((id) => !ids.includes(id)),
  scenarios,
  changeDeltas,
});
const fails = (id: string) => ({ ok: false, removed: [id] });
const changedSteps = scenario('ER-002', { outcome: 'the report status is "awaiting approval"' });

describe('checkRatchet', () => {
  it('passes when the list is kept or grows', () => {
    expect(checkRatchet(target, target)).toEqual({ ok: true });
    expect(checkRatchet(target, { ...target, implemented: [...target.implemented, 'ER-003'] })).toEqual({ ok: true });
  });

  it('SA-011 fails naming every id removed without a change to its scenario, once, in list order', () => {
    expect(checkRatchet(target, pr(['ER-002', 'ER-001'], target.scenarios, [held]))).toEqual({
      ok: false,
      removed: ['ER-001', 'ER-002'],
    });
    const twice: RatchetSide = { ...target, implemented: ['ER-001', 'ER-001'] };
    expect(checkRatchet(twice, pr(['ER-001'], target.scenarios, [held]))).toEqual(fails('ER-001'));
  });

  it.each([
    ['steps', changedSteps, [delta('c1', 'ADDED', SUBMIT, ['ER-001', 'ER-002'], { version: 'v2' })]],
    ['title', scenario('ER-002', { title: 'Submit a report with receipts' }), [delta('c1', 'ADDED', SUBMIT, ['ER-001', 'ER-002'], { version: 'v2' })]],
    ['tags', scenario('ER-002', { tags: '@app @ui' }), [delta('c1', 'ADDED', SUBMIT, ['ER-001', 'ER-002'], { version: 'v2' })]],
    ['requirement name', scenario('ER-002', { requirement: 'Send a report' }), [delta('c1', 'ADDED', 'Send a report', ['ER-001', 'ER-002'])]],
    ['capability', scenario('ER-002', { capability: 'expense-claims' }), [delta('c1', 'ADDED', SUBMIT, ['ER-001'])]],
  ])('SA-012 passes when the change rewrites the %s of the removed scenario', (_what, changed, deltas) => {
    expect(checkRatchet(target, pr(['ER-002'], replace('ER-002', changed), deltas))).toEqual({ ok: true });
  });

  it.each([
    ['the change that holds it drops it', [delta('c1', 'ADDED', SUBMIT, ['ER-001'])]],
    ['a new change removes its requirement', [held, delta('c2', 'REMOVED', SUBMIT, [])]],
    ['a new change modifies its requirement without it, the holding change kept', [held, delta('c2', 'MODIFIED', SUBMIT, ['ER-001'])]],
  ])('SA-012 passes when %s', (_how, deltas) => {
    expect(checkRatchet(target, pr(['ER-002'], replace('ER-002', null), deltas))).toEqual({ ok: true });
  });

  it('passes when a new change modifies a requirement of the main specs without the scenario', () => {
    const synced: RatchetSide = { ...target, changeDeltas: [] };
    const modified = pr(['ER-002'], replace('ER-002', null), [delta('c2', 'MODIFIED', SUBMIT, ['ER-001'])]);
    expect(checkRatchet(synced, modified)).toEqual({ ok: true });
    const added = pr(['ER-002'], replace('ER-002', null), [delta('c2', 'ADDED', SUBMIT, ['ER-001'])]);
    expect(checkRatchet(synced, added)).toEqual(fails('ER-002'));
  });

  it('fails when the scenario changes outside a change, or its change is deleted or archived without sync', () => {
    expect(checkRatchet(target, pr(['ER-002'], replace('ER-002', changedSteps), [held]))).toEqual(fails('ER-002'));
    expect(checkRatchet(target, pr(['ER-002'], replace('ER-002', null), []))).toEqual(fails('ER-002'));
  });

  it('fails when the holding change is deleted while another delta on the requirement is edited, renamed or added', () => {
    const other = delta('c0', 'MODIFIED', SUBMIT, ['ER-001']);
    const both: RatchetSide = { ...target, changeDeltas: [other, held] };
    const gone = replace('ER-002', null);
    for (const deltas of [
      [delta('c0', 'MODIFIED', SUBMIT, ['ER-001'], { version: 'v2' })],
      [delta('c0-renamed', 'MODIFIED', SUBMIT, ['ER-001'])],
      [other, delta('c3', 'ADDED', SUBMIT, ['ER-099'])],
    ]) {
      expect(checkRatchet(both, pr(['ER-002'], gone, deltas))).toEqual(fails('ER-002'));
    }
  });

  it('a delta already on the target, or one of another capability or scenario, justifies nothing', () => {
    const elsewhere = delta('c2', 'MODIFIED', SUBMIT, ['ER-002'], { capability: 'expense-claims' });
    expect(checkRatchet(target, pr(['ER-002'], replace('ER-002', changedSteps), [held, elsewhere]))).toEqual(fails('ER-002'));
    const other = replace('ER-001', scenario('ER-001', { outcome: 'the report is archived' }));
    const rewritten = delta('c1', 'ADDED', SUBMIT, ['ER-001'], { version: 'v2' });
    expect(checkRatchet(target, pr(['ER-002'], other, [rewritten]))).toEqual(fails('ER-002'));
  });

  it('fails for a listed id that has no scenario on the target branch, even if the pull request adds one', () => {
    const orphan: RatchetSide = { implemented: ['ER-009'], scenarios: [], changeDeltas: [] };
    const added = delta('c2', 'ADDED', SUBMIT, ['ER-009']);
    expect(checkRatchet(orphan, { implemented: [], scenarios: [], changeDeltas: [added] })).toEqual(fails('ER-009'));
    expect(checkRatchet(orphan, { implemented: [], scenarios: [scenario('ER-009')], changeDeltas: [added] })).toEqual(
      fails('ER-009'),
    );
  });

  it('justifies an id shared across capabilities when any of its scenarios is changed in a change', () => {
    const claims = scenario('ER-001', { capability: 'expense-claims' });
    const claimsHeld = delta('c9', 'ADDED', SUBMIT, ['ER-001'], { capability: 'expense-claims' });
    const shared: RatchetSide = { implemented: ['ER-001'], scenarios: [scenario('ER-001'), claims], changeDeltas: [held, claimsHeld] };
    const paid = scenario('ER-001', { capability: 'expense-claims', outcome: 'the claim is paid' });
    const kept = { implemented: [], scenarios: [paid, scenario('ER-001')], changeDeltas: [held, claimsHeld] };
    expect(checkRatchet(shared, kept)).toEqual(fails('ER-001'));
    const rewritten = { ...kept, changeDeltas: [held, { ...claimsHeld, text: 'v2' }] };
    expect(checkRatchet(shared, rewritten)).toEqual({ ok: true });
  });
});
