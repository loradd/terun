// SPDX-License-Identifier: AGPL-3.0-only
// Usage: node src/check-ratchet.ts --target <checkout> --pull-request <checkout>
// Fails when the pull request removes an id from implemented.json without modifying that scenario in a change
// (SA-011, SA-012). Run it from the target branch: its rule and its OpenSpec CLI (the repository this file belongs
// to) read both checkouts. See ratchet-command.ts.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ratchetFromArgs } from './ratchet-command.ts';

// pnpm runs scripts in the package folder; INIT_CWD is where the user started the command.
const cwd = process.env['INIT_CWD'] ?? process.cwd();
const binRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const { code, output } = ratchetFromArgs(process.argv.slice(2), cwd, binRoot);
(code === 0 ? console.log : console.error)(output);
process.exit(code);
