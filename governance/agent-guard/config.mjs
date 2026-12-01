import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function projectRoot() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return process.env.CLAUDE_PROJECT_DIR ?? path.resolve(here, '..', '..');
}

/**
 * This process's environment without the `GIT_*` variables that git exports to hooks
 * (GIT_DIR, GIT_INDEX_FILE, GIT_WORK_TREE, ...), so a git child process uses its own `cwd`.
 */
export function gitFreeEnv(env = process.env) {
  return Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith('GIT_')));
}

/** The shared git directory: `.git` of the main checkout, also when `root` is a worktree. */
function gitCommonDir(root) {
  const r = spawnSync('git', ['rev-parse', '--git-common-dir'], { cwd: root, encoding: 'utf8', env: gitFreeEnv() });
  return r.status === 0 ? path.resolve(root, r.stdout.trim()) : path.join(root, '.git');
}

export function loadContext(root = projectRoot(), env = process.env) {
  const config = JSON.parse(readFileSync(path.join(root, 'governance', 'protected-paths.json'), 'utf8'));
  const termsFile = env[config.sensitiveTermsEnv] ?? path.join(gitCommonDir(root), config.sensitiveTermsGitFile);
  const sensitiveTerms = existsSync(termsFile)
    ? readFileSync(termsFile, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
    : [];
  return { root, patterns: config.protected, unlocked: env[config.unlockEnv] === '1', sensitiveTerms };
}
