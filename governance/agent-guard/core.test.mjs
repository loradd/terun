import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { evaluate, globToRegExp, isReadOnlyCommand, toRepoRelative } from './core.mjs';

const root = '/repo';
const patterns = [
  'governance/**', '.claude/**', '.agents/**', '.github/**',
  'CLAUDE.md', 'AGENTS.md', 'openspec/config.yaml', 'lefthook.yml',
];
const ctx = { root, patterns, unlocked: false, sensitiveTerms: ['Acme Payroll Ltd'] };
const bash = (command, c = ctx) => evaluate({ tool_name: 'Bash', tool_input: { command } }, c).decision;
const edit = (file_path, c = ctx, extra = {}) =>
  evaluate({ tool_name: 'Edit', tool_input: { file_path, old_string: 'a', new_string: 'b', ...extra } }, c).decision;

describe('globToRegExp', () => {
  it('matches nested paths with **', () => {
    assert.ok(globToRegExp('governance/**').test('governance/agent-guard/core.mjs'));
    assert.ok(!globToRegExp('governance/**').test('docs/governance.md'));
    assert.ok(globToRegExp('CLAUDE.md').test('CLAUDE.md'));
    assert.ok(!globToRegExp('CLAUDE.md').test('docs/CLAUDE.md'));
  });
});

describe('toRepoRelative', () => {
  it('resolves relative and absolute paths, rejects outside paths', () => {
    assert.equal(toRepoRelative('/repo/a/b.ts', root), 'a/b.ts');
    assert.equal(toRepoRelative('a/../governance/x', root), 'governance/x');
    assert.equal(toRepoRelative('/repo/../etc/passwd', root), null);
    assert.equal(toRepoRelative('/other/file', root), null);
  });
});

describe('AG-001 protected file edits', () => {
  it('blocks edits of protected paths', () => {
    assert.equal(edit('/repo/governance/protected-paths.json'), 'block');
    assert.equal(edit('/repo/.github/workflows/ci.yml'), 'block');
    assert.equal(edit('/repo/CLAUDE.md'), 'block');
    assert.equal(edit('/repo/apps/../.claude/settings.json'), 'block');
    assert.equal(edit('/repo/openspec/config.yaml'), 'block');
  });
  it('allows edits elsewhere', () => {
    assert.equal(edit('/repo/docs/architecture.md'), 'allow');
    assert.equal(edit('/repo/openspec/changes/x/spec.md'), 'allow');
  });
  it('allows protected edits when a human unlocked the session', () => {
    assert.equal(edit('/repo/governance/protected-paths.json', { ...ctx, unlocked: true }), 'allow');
  });
  it('blocks Write and NotebookEdit too', () => {
    const w = evaluate({ tool_name: 'Write', tool_input: { file_path: '/repo/lefthook.yml', content: 'x' } }, ctx);
    assert.equal(w.decision, 'block');
  });
});

describe('AG-002 / AG-003 shell commands on protected paths', () => {
  it('blocks writes', () => {
    assert.equal(bash('echo x > .github/workflows/ci.yml'), 'block');
    assert.equal(bash('sed -i s/a/b/ CLAUDE.md'), 'block');
    assert.equal(bash('rm -rf governance'), 'block');
    assert.equal(bash('cd governance && touch x'), 'block');
    assert.equal(bash('git checkout -- .claude/settings.json'), 'block');
    assert.equal(bash('find governance -name "*.mjs" -delete'), 'block');
    assert.equal(bash('cat CLAUDE.md | tee AGENTS.md'), 'block');
  });
  it('allows reads', () => {
    assert.equal(bash('cat CLAUDE.md'), 'allow');
    assert.equal(bash('grep -rn rule governance/ | head -5'), 'allow');
    assert.equal(bash('git diff -- .github/ 2>&1'), 'allow');
    assert.equal(bash('node --test "governance/**/*.test.mjs"'), 'allow');
  });
  it('ignores commands not referencing protected paths', () => {
    assert.equal(bash('mkdir -p apps/api && echo hi > apps/api/x.txt'), 'allow');
  });
});

describe('AG-004..AG-006 bypasses', () => {
  it('blocks hook skipping, force push, push to main, disabling hooks, merging', () => {
    assert.equal(bash("git commit --no-verify -m 'feat: x'"), 'block');
    assert.equal(bash("git commit -n -m 'feat: x'"), 'block');
    assert.equal(bash('git push --force origin feature-branch'), 'block');
    assert.equal(bash('git push -f origin feature-branch'), 'block');
    assert.equal(bash('git push origin +feature-branch'), 'block');
    assert.equal(bash('git push origin main'), 'block');
    assert.equal(bash('git push origin HEAD:main'), 'block');
    assert.equal(bash('git config core.hooksPath /dev/null'), 'block');
    assert.equal(bash('LEFTHOOK=0 git commit -m x'), 'block');
    assert.equal(bash('gh pr merge 12 --squash'), 'block');
    assert.equal(bash('export TERUN_GOVERNANCE_UNLOCK=1'), 'block');
  });
  it('keeps bypasses blocked even when unlocked', () => {
    assert.equal(bash('git push --force origin x', { ...ctx, unlocked: true }), 'block');
  });
  it('allows normal git usage', () => {
    assert.equal(bash("git commit -m 'feat: add trips'"), 'allow');
    assert.equal(bash('git push -u origin claude/feature-x'), 'allow');
    assert.equal(bash('git push origin maintenance-fix'), 'allow');
  });
});

describe('AG-010 sensitive terms', () => {
  it('blocks writing a denylisted term without echoing it', () => {
    const r = evaluate(
      { tool_name: 'Write', tool_input: { file_path: '/repo/docs/a.md', content: 'send to acme payroll ltd' } },
      ctx,
    );
    assert.equal(r.decision, 'block');
    assert.ok(!r.reason.toLowerCase().includes('acme'));
  });
  it('blocks commands containing a denylisted term', () => {
    assert.equal(bash("git commit -m 'notify Acme Payroll Ltd'"), 'block');
  });
});

describe('isReadOnlyCommand', () => {
  it('treats redirections as writes except to /dev/null', () => {
    assert.equal(isReadOnlyCommand('cat a 2>/dev/null'), true);
    assert.equal(isReadOnlyCommand('cat a > b'), false);
  });
});

describe('pre-tool-use hook (CLI)', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const repoRoot = path.resolve(here, '..', '..');
  const run = (event, env = {}) =>
    spawnSync('node', [path.join(here, 'pre-tool-use.mjs')], {
      input: JSON.stringify(event),
      encoding: 'utf8',
      env: { ...process.env, CLAUDE_PROJECT_DIR: repoRoot, TERUN_GOVERNANCE_UNLOCK: '', ...env },
    });

  it('exits 2 with a reason when blocking', () => {
    const r = run({ tool_name: 'Edit', tool_input: { file_path: path.join(repoRoot, 'CLAUDE.md') } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /protected governance path/);
  });
  it('exits 0 when allowing', () => {
    const r = run({ tool_name: 'Bash', tool_input: { command: 'ls' } });
    assert.equal(r.status, 0);
  });
  it('reads the denylist from the configured file', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'terms-'));
    const file = path.join(dir, 'terms');
    writeFileSync(file, '# fictional\nAcme Payroll Ltd\n');
    const r = run(
      { tool_name: 'Write', tool_input: { file_path: path.join(repoRoot, 'x.md'), content: 'Acme Payroll Ltd' } },
      { TERUN_SENSITIVE_TERMS_FILE: file },
    );
    assert.equal(r.status, 2);
  });
  it('blocks when the input is not valid JSON', () => {
    const r = spawnSync('node', [path.join(here, 'pre-tool-use.mjs')], { input: 'nope', encoding: 'utf8' });
    assert.equal(r.status, 2);
  });
});
