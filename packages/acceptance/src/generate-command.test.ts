// SPDX-License-Identifier: AGPL-3.0-only
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { generateCommand, generateFeatures } from './generate-command.ts';
import { parseScenario, toFeature } from './scenario.ts';

// One unique folder per test file and process: test files and mutation workers run in parallel,
// so each removes only the folder it created.
const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.test-tmp');
mkdirSync(base, { recursive: true });
const scratch = mkdtempSync(path.join(base, 'generate-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
const tmp = () => mkdtempSync(path.join(scratch, 'case-'));

const ok = (capability: string, id: string) =>
  parseScenario(capability, 'A requirement', {
    name: `${id} A scenario`,
    rawText: '- **GIVEN** a fictional user "E1"\n- **THEN** it works\n- **TAGS** @app',
  });
const scenarios = [ok('trips', 'TR-001'), ok('trips', 'TR-002'), ok('leave', 'LV-001')];

describe('generateFeatures', () => {
  it('writes one feature per capability, replacing stale features', () => {
    const root = tmp();
    const outDir = path.join(root, 'features', 'generated');
    mkdirSync(outDir, { recursive: true });
    writeFileSync(path.join(outDir, 'stale.feature'), 'old');
    const result = generateFeatures({ scenarios, outDir, checkOnly: false, root });
    expect(result).toEqual({
      code: 0,
      output: 'acceptance: 3 scenarios in 2 capabilities are valid; features written to features/generated.',
    });
    expect(readdirSync(outDir).sort()).toEqual(['leave.feature', 'trips.feature']);
    expect(readFileSync(path.join(outDir, 'trips.feature'), 'utf8')).toBe(toFeature('trips', scenarios.slice(0, 2)));
    expect(readFileSync(path.join(outDir, 'leave.feature'), 'utf8')).toBe(toFeature('leave', scenarios.slice(2)));
  });

  it('only validates with checkOnly', () => {
    const root = tmp();
    const outDir = path.join(root, 'out');
    expect(generateFeatures({ scenarios, outDir, checkOnly: true, root })).toEqual({
      code: 0,
      output: 'acceptance: 3 scenarios in 2 capabilities are valid.',
    });
    expect(existsSync(outDir)).toBe(false);
  });

  it('reports every scenario problem and writes nothing', () => {
    const root = tmp();
    const outDir = path.join(root, 'out');
    const broken = [...scenarios, ok('trips', 'TR-001'), ok('leave', 'LV-001')];
    const result = generateFeatures({ scenarios: broken, outDir, checkOnly: false, root });
    expect(result.code).toBe(1);
    expect(result.output).toMatch(/^acceptance: 2 scenario problem\(s\):\n- .*TR-001.*\n- .*LV-001/);
    expect(existsSync(outDir)).toBe(false);
  });
});

describe('generateCommand', () => {
  it('derives the root and the output folder from the src folder, and reads --check', () => {
    const root = tmp();
    const srcDir = path.join(root, 'packages', 'acceptance', 'src');
    const roots: string[] = [];
    const collect = (r: string) => {
      roots.push(r);
      return scenarios;
    };
    expect(generateCommand(['node', 'generate.ts'], srcDir, collect)).toEqual({
      code: 0,
      output:
        'acceptance: 3 scenarios in 2 capabilities are valid; features written to packages/acceptance/features/generated.',
    });
    expect(roots).toEqual([root]);
    expect(readdirSync(path.join(root, 'packages', 'acceptance', 'features', 'generated')).sort()).toEqual([
      'leave.feature',
      'trips.feature',
    ]);
    expect(generateCommand(['node', 'generate.ts', '--check'], srcDir, collect).output).toBe(
      'acceptance: 3 scenarios in 2 capabilities are valid.',
    );
  });
});
