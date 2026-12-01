// SPDX-License-Identifier: AGPL-3.0-only
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { checkFeatures, createRunner, runImplemented } from './run.ts';

const feature = [
  '@capability:demo',
  'Feature: demo',
  '',
  '  @XX-001 @app',
  '  Scenario: XX-001 Implemented scenario',
  '    Given a fictional user "E1"',
  '    Then the answer is 42',
  '',
  '  @XX-002 @app',
  '  Scenario: XX-002 Not implemented yet',
  '    Given a step nobody wrote',
  '',
].join('\n');

const steps = [
  "import { Given, Then } from '@cucumber/cucumber';",
  "Given('a fictional user {string}', function (_name) {});",
  "Then('the answer is {int}', function (n) { if (n !== 42) throw new Error('wrong'); });",
  '',
].join('\n');

// Inside the package (git-ignored), so that step modules can resolve @cucumber/cucumber.
const scratch = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.test-tmp');
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function fixture(withSteps: boolean): { features: string; support: string } {
  mkdirSync(scratch, { recursive: true });
  const dir = mkdtempSync(path.join(scratch, 'acceptance-'));
  const features = path.join(dir, 'features');
  const support = path.join(dir, 'steps');
  mkdirSync(features);
  mkdirSync(support);
  writeFileSync(path.join(features, 'demo.feature'), feature);
  if (withSteps) writeFileSync(path.join(support, 'demo.steps.mjs'), steps);
  return { features, support };
}

describe('runImplemented', () => {
  it('SA-004 fails when an implemented scenario has an undefined step, naming the scenario', async () => {
    const dirs = fixture(false);
    const result = await runImplemented({ ...dirs, ids: ['XX-001'] });
    expect(result.success).toBe(false);
    expect(result.output).toMatch(/XX-001/);
    expect(result.output).toMatch(/undefined/i);
  });

  it('passes when every step of the implemented scenarios is bound and green', async () => {
    const result = await runImplemented({ ...fixture(true), ids: ['XX-001'] });
    expect(result.success).toBe(true);
  });

  it('does not run scenarios that are not marked as implemented', async () => {
    const result = await runImplemented({ ...fixture(true), ids: ['XX-001'] });
    expect(result.output).toMatch(/1 scenario \(1 passed\)/);
    expect(result.output).not.toMatch(/XX-002/);
  });

  it('succeeds without running anything when no scenario is implemented yet', async () => {
    const result = await runImplemented({ ...fixture(false), ids: [] });
    expect(result.success).toBe(true);
  });
});

describe('full flow in one process (as in acceptance.ts)', () => {
  const tsSteps = steps.replace("function (_name) {}", 'function (_name: string) {}').replace('function (n)', 'function (n: number)');

  it('passes an implemented scenario with TypeScript steps after the parse check', async () => {
    const dirs = fixture(false);
    writeFileSync(path.join(dirs.support, 'demo.steps.ts'), tsSteps);
    const runner = await createRunner(dirs);
    expect((await runner.checkFeatures()).success).toBe(true);
    const result = await runner.runImplemented(['XX-001']);
    expect(result.output).toMatch(/1 scenario \(1 passed\)/);
    expect(result.success).toBe(true);
  });

  it('rejects ids that do not exist in the generated features', async () => {
    const runner = await createRunner(fixture(true));
    const result = await runner.runImplemented(['ZZ-999']);
    expect(result.success).toBe(false);
    expect(result.output).toMatch(/unknown scenario id\(s\): ZZ-999/);
  });

  it('rejects ids that are not well formed, so they cannot inject a tag expression', async () => {
    const runner = await createRunner(fixture(true));
    const result = await runner.runImplemented(['XX-001 or not @XX-001']);
    expect(result.success).toBe(false);
    expect(result.output).toMatch(/malformed scenario id/);
  });
});

describe('checkFeatures', () => {
  it('accepts features that Cucumber can parse, even without step definitions', async () => {
    expect((await checkFeatures(fixture(false))).success).toBe(true);
  });

  it('rejects a feature Cucumber cannot parse', async () => {
    const dirs = fixture(false);
    writeFileSync(path.join(dirs.features, 'broken.feature'), 'Feature: broken\n  Scenario: stray text\n    Given a step\n    this line is not a step\n');
    expect((await checkFeatures(dirs)).success).toBe(false);
  });
});
