// SPDX-License-Identifier: AGPL-3.0-only
// Usage: node src/generate.ts [--check]
// Validates every OpenSpec scenario and writes one Gherkin feature per capability to features/generated/.
// With --check it only validates. Exit code 1 when any scenario breaks the rules. See generate-command.ts.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateCommand } from './generate-command.ts';

const { code, output } = generateCommand(process.argv, path.dirname(fileURLToPath(import.meta.url)));
(code === 0 ? console.log : console.error)(output);
process.exit(code);
