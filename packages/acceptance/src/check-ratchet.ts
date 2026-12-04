// SPDX-License-Identifier: AGPL-3.0-only
// Usage: node src/check-ratchet.ts <checkout of the target branch>
// Fails when the pull request removes an id from implemented.json without modifying that scenario in a change
// (SA-011, SA-012). The pull request is the repository this file belongs to. See ratchet-command.ts.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ratchetCommand } from './ratchet-command.ts';

const targetRoot = process.argv[2];
if (!targetRoot) {
  console.error('ratchet: usage: node src/check-ratchet.ts <checkout of the target branch>');
  process.exit(2);
}
const pullRequestRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const { code, output } = ratchetCommand({ targetRoot: path.resolve(targetRoot), pullRequestRoot });
(code === 0 ? console.log : console.error)(output);
process.exit(code);
