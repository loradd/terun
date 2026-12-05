// SPDX-License-Identifier: AGPL-3.0-only
// Steps of capability spec-driven-acceptance (@app: the pure functions of this package, no I/O).
import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { checkRatchet, type RatchetSide } from '../src/ratchet.ts';
import { parseScenario, requirementKey, type Scenario } from '../src/scenario.ts';

// "the check passes" and "the check fails naming ..." are shared by every scenario about a check (other capabilities
// use the same wording): a WHEN step stores its outcome in `check`, and these THEN steps only read it.
interface CheckWorld {
  check?: { readonly passed: boolean; readonly named: readonly string[] };
}
interface RatchetWorld extends CheckWorld {
  target?: RatchetSide;
  pullRequest?: RatchetSide;
}

// A fictional scenario of a fictional capability; only its id and text matter to the ratchet.
const scenario = (id: string, outcome: string): Scenario =>
  parseScenario('expense-reports', 'Submit a report', {
    name: `${id} Submit a complete report`,
    rawText: [
      '- **GIVEN** a draft report of employee "E1"',
      '- **WHEN** "E1" submits the report',
      `- **THEN** ${outcome}`,
      '- **TAGS** @app',
    ].join('\n'),
  });

Given('{string} is listed as implemented on the target branch', function (this: RatchetWorld, id: string) {
  this.target = { implemented: [id], scenarios: [scenario(id, 'the report status is "submitted"')], changeDeltas: [] };
});

Given(
  'a pull request removes {string} from the list without changing its requirement',
  function (this: RatchetWorld, id: string) {
    assert.ok(this.target);
    this.pullRequest = { ...this.target, implemented: this.target.implemented.filter((i) => i !== id) };
  },
);

Given(
  'a pull request modifies the steps of scenario {string} in a change and removes {string} from the list',
  function (this: RatchetWorld, modified: string, removed: string) {
    assert.ok(this.target);
    this.pullRequest = {
      implemented: this.target.implemented.filter((i) => i !== removed),
      scenarios: this.target.scenarios.map((s) =>
        s.id === modified ? scenario(modified, 'the report status is "awaiting approval"') : s,
      ),
      // The change that modifies the scenario carries a MODIFIED delta for its requirement.
      changeDeltas: [
        {
          change: 'c1',
          operation: 'MODIFIED',
          capability: 'expense-reports',
          requirement: requirementKey('expense-reports', 'Submit a report'), text: 'MODIFIED Submit a report', scenarioIds: [modified] },
      ],
    };
  },
);

When('the ratchet check runs', function (this: RatchetWorld) {
  assert.ok(this.target && this.pullRequest);
  const result = checkRatchet(this.target, this.pullRequest);
  this.check = { passed: result.ok, named: result.ok ? [] : result.removed };
});

Then('the check fails naming {string}', function (this: CheckWorld, name: string) {
  assert.equal(this.check?.passed, false);
  assert.deepEqual(this.check.named, [name]);
});

Then('the check passes', function (this: CheckWorld) {
  assert.deepEqual(this.check, { passed: true, named: [] });
});
