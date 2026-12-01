import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mutationTargets } from './targets.mjs';

describe('mutation targets', () => {
  it('keeps TypeScript sources of any workspace package or app', () => {
    assert.deepEqual(
      mutationTargets(['packages/acceptance/src/scenario.ts', 'packages/new/src/a/b.tsx', 'apps/api/src/main.mts']),
      ['packages/acceptance/src/scenario.ts', 'packages/new/src/a/b.tsx', 'apps/api/src/main.mts'],
    );
  });
  it('drops tests, declarations and files outside package sources', () => {
    assert.deepEqual(
      mutationTargets([
        'packages/acceptance/src/scenario.test.ts',
        'packages/x/src/y.spec.tsx',
        'packages/x/src/types.d.ts',
        'packages/x/vitest.config.ts',
        'governance/mutation/targets.mjs',
        'docs/a.ts',
        'packages/x/src/readme.md',
      ]),
      [],
    );
  });
});
