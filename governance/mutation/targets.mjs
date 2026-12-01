// Which files mutation testing mutates: TypeScript sources of the workspace packages, without tests.
import path from 'node:path';

const SOURCE = /^(packages|apps)\/[^/]+\/src\/.+\.(ts|tsx|mts)$/;
const NOT_SOURCE = /(\.(test|spec)\.[cm]?tsx?|\.d\.[cm]?ts)$/;

/** Stryker `mutate` globs for a full run. */
export const MUTATE = [
  '{packages,apps}/*/src/**/*.{ts,tsx,mts}',
  '!**/*.{test,spec}.{ts,tsx,mts}',
  '!**/*.d.{ts,mts}',
];

/** Keeps the repository-relative paths that a full run would mutate. */
export function mutationTargets(files) {
  return files
    .map((f) => f.split(path.sep).join('/'))
    .filter((f) => SOURCE.test(f) && !NOT_SOURCE.test(f));
}
