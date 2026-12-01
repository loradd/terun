import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { gitFreeEnv, loadContext } from './config.mjs';
import { evaluate } from './core.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ctx = { ...loadContext(repoRoot, {}), root: '/repo', unlocked: false };
const edit = (file) => evaluate({ tool_name: 'Edit', tool_input: { file_path: file, new_string: 'x' } }, ctx).decision;
const bash = (command) => evaluate({ tool_name: 'Bash', tool_input: { command } }, ctx).decision;

describe('protected rule files (governance/protected-paths.json)', () => {
  it('protects the files that define checks, supply chain and toolchain', () => {
    for (const f of ['package.json', 'pnpm-workspace.yaml', 'tsconfig.base.json', '.nvmrc']) {
      assert.equal(edit(`/repo/${f}`), 'block', f);
    }
  });
  it('protects the git hooks and the git configuration', () => {
    assert.equal(edit('/repo/.git/hooks/pre-commit'), 'block');
    assert.equal(edit('/repo/.git/config'), 'block');
    assert.equal(bash('rm -f .git/hooks/pre-commit .git/hooks/commit-msg'), 'block');
    assert.equal(bash("printf '[core]\\n\\thooksPath = x\\n' >> .git/config"), 'block');
  });
  it('keeps ordinary work allowed', () => {
    assert.equal(edit('/repo/packages/domain/package.json'), 'allow');
    assert.equal(edit('/repo/packages/domain/tsconfig.json'), 'allow');
    assert.equal(bash('cd packages/domain && pnpm add -D example-lib'), 'allow');
    assert.equal(bash("git commit -m 'feat(expense-reports): add mileage'"), 'allow');
    assert.equal(bash('cat package.json .nvmrc'), 'allow');
  });
});

/** Runs `fn` with extra variables in this process's environment, as git sets them for a hook. */
function withParentEnv(vars, fn) {
  const saved = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  Object.assign(process.env, vars);
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

/** A temporary main checkout with a linked worktree and a denylist in the common git directory. */
function worktreeWithDenylist() {
  const dir = mkdtempSync(path.join(tmpdir(), 'wt-'));
  const main = path.join(dir, 'main');
  const git = (cwd, ...args) => {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: gitFreeEnv() });
    assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  };
  mkdirSync(path.join(main, 'governance'), { recursive: true });
  cpSync(path.join(repoRoot, 'governance', 'protected-paths.json'), path.join(main, 'governance', 'protected-paths.json'));
  git(main, 'init', '-q');
  git(main, '-c', 'user.name=E1', '-c', 'user.email=e1@example.test', 'commit', '-q', '--allow-empty', '-m', 'init');
  git(main, 'worktree', 'add', '-q', path.join(dir, 'wt'));
  mkdirSync(path.join(dir, 'wt', 'governance'), { recursive: true });
  cpSync(path.join(main, 'governance', 'protected-paths.json'), path.join(dir, 'wt', 'governance', 'protected-paths.json'));
  writeFileSync(path.join(main, '.git', 'info', 'sensitive-terms'), 'Acme Payroll Ltd\n');
  return path.join(dir, 'wt');
}

describe('sensitive terms in a git worktree', () => {
  it('reads the denylist from the common git directory', () => {
    assert.deepEqual(loadContext(worktreeWithDenylist(), {}).sensitiveTerms, ['Acme Payroll Ltd']);
  });
  it('works inside a git hook, whose environment points git at another index', () => {
    withParentEnv({ GIT_INDEX_FILE: path.join(tmpdir(), 'missing-dir-e1', 'index') }, () => {
      assert.deepEqual(loadContext(worktreeWithDenylist(), {}).sensitiveTerms, ['Acme Payroll Ltd']);
    });
  });
  it('resolves the given root even when GIT_DIR points to an unrelated repository', () => {
    const wt = worktreeWithDenylist();
    const unrelated = mkdtempSync(path.join(tmpdir(), 'other-'));
    withParentEnv({ GIT_DIR: path.join(unrelated, '.git'), GIT_WORK_TREE: unrelated }, () => {
      assert.deepEqual(loadContext(wt, {}).sensitiveTerms, ['Acme Payroll Ltd']);
    });
  });
});
