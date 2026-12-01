// Allowed Conventional Commit scopes: capability names found under openspec/ plus technical scopes.
// Used by the commit-msg hook (commitlint) and by the PR title check in CI.
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TECHNICAL_SCOPES = ['ci', 'deps', 'governance', 'release', 'docs', 'repo'];

const dirs = (dir) =>
  existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : [];

/** Capability folders: openspec/specs/<cap> and openspec/changes/[archive/]<change>/specs/<cap>. */
export function capabilityNames(root) {
  const openspec = path.join(root, 'openspec');
  const changes = path.join(openspec, 'changes');
  const changeDirs = [
    ...dirs(changes).filter((c) => c !== 'archive').map((c) => path.join(changes, c)),
    ...dirs(path.join(changes, 'archive')).map((c) => path.join(changes, 'archive', c)),
  ];
  const names = [...dirs(path.join(openspec, 'specs')), ...changeDirs.flatMap((c) => dirs(path.join(c, 'specs')))];
  return [...new Set(names)].sort();
}

export function allowedScopes(root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')) {
  return [...new Set([...capabilityNames(root), ...TECHNICAL_SCOPES])];
}
