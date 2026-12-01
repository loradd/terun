import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { allowedScopes, capabilityNames } from './commit-scopes.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lint = (message) =>
  spawnSync('pnpm', ['-s', 'commit:lint'], { cwd: root, input: message, encoding: 'utf8' });

describe('commit scopes', () => {
  it('lists capability folders of specs, changes and archived changes', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'scopes-'));
    for (const p of ['specs/a', 'changes/c1/specs/b', 'changes/archive/c0/specs/c', 'changes/c2']) {
      mkdirSync(path.join(dir, 'openspec', p), { recursive: true });
    }
    assert.deepEqual(capabilityNames(dir), ['a', 'b', 'c']);
  });
  it('adds the technical scopes', () => {
    const scopes = allowedScopes();
    for (const s of ['expense-reports', 'agent-governance', 'ci', 'deps', 'governance', 'release', 'docs', 'repo']) {
      assert.ok(scopes.includes(s), s);
    }
  });
});

describe('commit message lint', () => {
  it('RM-002 rejects an unknown scope listing the allowed scopes', () => {
    const r = lint('feat(invoices): add export');
    assert.notEqual(r.status, 0);
    assert.match(r.stdout, /scope must be one of \[.*expense-reports.*\]/);
  });
  it('RM-003 accepts a capability scope', () => {
    assert.equal(lint('fix(expense-reports): round totals per line').status, 0);
  });
  it('accepts technical scopes and no scope', () => {
    assert.equal(lint('chore(deps): update lefthook').status, 0);
    assert.equal(lint('docs: explain the release train').status, 0);
  });
  it('rejects a message that is not a Conventional Commit', () => {
    assert.notEqual(lint('Updated stuff').status, 0);
  });
});
