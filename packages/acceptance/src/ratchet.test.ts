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

const target: RatchetSide = {
  implemented: ['ER-001', 'ER-002'],
  scenarios: [scenario('ER-001'), scenario('ER-002')],
  changeDeltas: [],
};
/** Deltas that the pull request adds or edits, touching the given requirements. */
const delta = (capability: string, requirement: string, scenarioIds: string[] = []): ChangeDelta => ({
  capability,
  requirement: requirementKey(capability, requirement),
  text: `edited ${capability}/${requirement}`,
  scenarioIds,
});
const edited = (capability: string): ChangeDelta[] => [delta(capability, 'Submit a report')];
/** By default a change of the pull request touches the requirement of the target scenarios. */
const inChange = edited('expense-reports');
const without = (
  ids: string[],
  scenarios: readonly Scenario[] = target.scenarios,
  changeDeltas: readonly ChangeDelta[] = inChange,
): RatchetSide => ({ implemented: target.implemented.filter((id) => !ids.includes(id)), scenarios, changeDeltas });
const replace = (id: string, next: Scenario | null) =>
  target.scenarios.flatMap((s) => (s.id === id ? (next ? [next] : []) : [s]));

describe('checkRatchet', () => {
  it('passes when the list is kept or grows', () => {
    expect(checkRatchet(target, target)).toEqual({ ok: true });
    expect(checkRatchet(target, { ...target, implemented: [...target.implemented, 'ER-003'] })).toEqual({ ok: true });
    expect(checkRatchet(target, without([], replace('ER-002', null), []))).toEqual({ ok: true });
  });

  it('SA-011 fails naming every id removed without a change to its scenario, once, in list order', () => {
    expect(checkRatchet(target, without(['ER-002', 'ER-001']))).toEqual({ ok: false, removed: ['ER-001', 'ER-002'] });
    const twice: RatchetSide = { ...target, implemented: ['ER-001', 'ER-001'] };
    expect(checkRatchet(twice, without(['ER-001']))).toEqual({ ok: false, removed: ['ER-001'] });
  });

  it.each([
    ['steps', scenario('ER-002', { outcome: 'the report status is "awaiting approval"' })],
    ['title', scenario('ER-002', { title: 'Submit a report with receipts' })],
    ['tags', scenario('ER-002', { tags: '@app @ui' })],
    ['requirement name', scenario('ER-002', { requirement: 'Send a report' })],
    ['capability', scenario('ER-002', { capability: 'expense-claims' })],
  ])('SA-012 passes when the pull request changes the %s of the removed scenario', (_what, changed) => {
    expect(checkRatchet(target, without(['ER-002'], replace('ER-002', changed)))).toEqual({ ok: true });
  });

  it('SA-012 passes when the pull request removes the scenario itself', () => {
    expect(checkRatchet(target, without(['ER-002'], replace('ER-002', null)))).toEqual({ ok: true });
  });

  it.each([
    ['edited outside a change', scenario('ER-002', { outcome: 'the report is archived' })],
    ['removed by deleting its change or archiving it without sync', null],
  ])('fails when the scenario is %s: no delta of an active change touches its requirement', (_how, next) => {
    expect(checkRatchet(target, without(['ER-002'], replace('ER-002', next), []))).toEqual({ ok: false, removed: ['ER-002'] });
    const elsewhere = edited('expense-claims');
    expect(checkRatchet(target, without(['ER-002'], replace('ER-002', next), elsewhere))).toEqual({
      ok: false,
      removed: ['ER-002'],
    });
  });

  it('fails when the only delta touching the requirement is already on the target branch, as it is', () => {
    const other = inChange;
    const withOther: RatchetSide = { ...target, changeDeltas: other };
    expect(checkRatchet(withOther, without(['ER-002'], replace('ER-002', null), other))).toEqual({
      ok: false,
      removed: ['ER-002'],
    });
    const changedDelta = other.map((d) => ({ ...d, text: `${d.text}, with ER-002 removed` }));
    expect(checkRatchet(withOther, without(['ER-002'], replace('ER-002', null), changedDelta))).toEqual({ ok: true });
  });

  it('SA-012 passes when a change renames the requirement and keeps the scenario id, not when only the id is elsewhere', () => {
    const renamed = scenario('ER-002', { requirement: 'Send a report' });
    const newName = delta('expense-reports', 'Send a report', ['ER-002']);
    expect(checkRatchet(target, without(['ER-002'], replace('ER-002', renamed), [newName]))).toEqual({ ok: true });
    const unchanged = { ...newName, scenarioIds: [] };
    expect(checkRatchet(target, without(['ER-002'], replace('ER-002', renamed), [unchanged]))).toEqual({
      ok: false,
      removed: ['ER-002'],
    });
    expect(checkRatchet(target, without(['ER-002'], target.scenarios, [newName]))).toEqual({ ok: false, removed: ['ER-002'] });
    // The same id in another capability is another scenario: it does not justify an edit outside a change.
    const otherCapability = delta('expense-claims', 'Send a report', ['ER-002']);
    expect(checkRatchet(target, without(['ER-002'], replace('ER-002', renamed), [otherCapability]))).toEqual({
      ok: false,
      removed: ['ER-002'],
    });
  });

  it('a change to another scenario does not justify the removal', () => {
    const other = replace('ER-001', scenario('ER-001', { outcome: 'the report is archived' }));
    expect(checkRatchet(target, without(['ER-002'], other))).toEqual({ ok: false, removed: ['ER-002'] });
  });

  it('fails for a listed id that has no scenario on the target branch, even if the pull request adds one', () => {
    const orphan: RatchetSide = { implemented: ['ER-009'], scenarios: [], changeDeltas: [] };
    expect(checkRatchet(orphan, without([], [], inChange))).toEqual({ ok: false, removed: ['ER-009'] });
    expect(checkRatchet(orphan, { implemented: [], scenarios: [scenario('ER-009')], changeDeltas: inChange })).toEqual({
      ok: false,
      removed: ['ER-009'],
    });
  });

  it('compares every scenario sharing an id across capabilities, whatever their order', () => {
    const both = [scenario('ER-001'), scenario('ER-001', { capability: 'expense-claims' })];
    const claims = edited('expense-claims');
    const shared: RatchetSide = { implemented: ['ER-001'], scenarios: both, changeDeltas: [] };
    const none: RatchetSide = { implemented: [], scenarios: [...both].reverse(), changeDeltas: [...inChange, ...claims] };
    expect(checkRatchet(shared, none)).toEqual({ ok: false, removed: ['ER-001'] });
    const changed = [scenario('ER-001'), scenario('ER-001', { capability: 'expense-claims', outcome: 'the claim is paid' })];
    expect(checkRatchet(shared, { implemented: [], scenarios: changed, changeDeltas: claims })).toEqual({ ok: true });
    expect(checkRatchet(shared, { implemented: [], scenarios: changed, changeDeltas: inChange })).toEqual({
      ok: false,
      removed: ['ER-001'],
    });
  });
});
