// Conventional Commits for commit messages (commit-msg hook) and PR titles (CI).
// Scopes: capability names under openspec/ plus technical scopes (design D7).
import { allowedScopes } from './commit-scopes.mjs';

export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [2, 'always', allowedScopes()],
  },
  helpUrl: 'https://github.com/loradd/terun/blob/main/docs/process.md#2a-commits-and-release-train',
};
