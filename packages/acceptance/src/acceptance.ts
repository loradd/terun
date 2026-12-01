// SPDX-License-Identifier: AGPL-3.0-only
// Usage: node src/acceptance.ts  (after node src/generate.ts). See acceptance-command.ts.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { acceptance } from './acceptance-command.ts';

const pkg = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { code, output } = await acceptance({
  features: path.join(pkg, 'features', 'generated'),
  support: path.join(pkg, 'steps'),
  implementedFile: path.join(pkg, 'implemented.json'),
});
(code === 0 ? console.log : console.error)(output);
process.exit(code);
