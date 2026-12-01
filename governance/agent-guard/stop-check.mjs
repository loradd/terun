#!/usr/bin/env node
// Claude Code Stop hook: the agent cannot finish its turn while `pnpm check` fails.
// On the second consecutive attempt (stop_hook_active) it lets the agent stop, so the failure
// is reported to the human instead of looping forever. CI remains the authority.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { projectRoot } from './config.mjs';

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  let event = {};
  try {
    event = JSON.parse(raw || '{}');
  } catch {
    /* ignore */
  }
  if (event.stop_hook_active) process.exit(0);

  const root = projectRoot();
  const pkgPath = path.join(root, 'package.json');
  if (!existsSync(pkgPath)) process.exit(0);
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  if (!pkg.scripts?.check) process.exit(0);

  const run = spawnSync('pnpm', ['-s', 'check'], {
    cwd: root,
    encoding: 'utf8',
    timeout: 15 * 60 * 1000,
    env: { ...process.env, OPENSPEC_TELEMETRY: '0' },
  });
  if (run.status === 0) process.exit(0);
  const output = `${run.stdout ?? ''}\n${run.stderr ?? ''}`.trim().slice(-4000);
  process.stderr.write(
    `pnpm check is failing. Fix it before finishing, or report the failure to the human.\n\n${output}\n`,
  );
  process.exit(2);
});
