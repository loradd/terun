# Governance

Rules that keep humans in control. Everything under this folder is **protected**: agents are
blocked from changing it locally, and CI requires a code owner for any change.

| File | Purpose |
|------|---------|
| `protected-paths.json` | Paths agents cannot modify (rules, agent configuration, pipelines, root `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.nvmrc`, `.git/hooks`, `.git/config`); unlock variable; denylist location |
| `agent-guard/core.mjs` | Pure decision logic: protected paths, allowlists per purpose, sensitive terms |
| `agent-guard/shell.mjs` | Shell lexer: splits a command into simple commands, words, redirections and heredoc text |
| `agent-guard/pre-tool-use.mjs` | Claude Code `PreToolUse` hook (exit 2 = blocked) |
| `agent-guard/stop-check.mjs` | Claude Code `Stop` hook: the agent cannot finish while `pnpm check` fails |
| `commit-scopes.mjs` | Allowed commit scopes: capability folders under `openspec/` plus `ci`, `deps`, `governance`, `release`, `docs`, `repo` |
| `commitlint.config.mjs` | Conventional Commits rules for commit messages and PR titles (`pnpm commit:lint`) |
| `../lefthook.yml` | Git hooks (L0): pre-commit spec validation, governance tests, sensitive terms, gitleaks if installed; commit-msg lint |
| `sensitive-scan.mjs` | Scans added diff lines for denylisted terms (L0 staged, L1 against the base branch) |
| `mutation/` | StrykerJS (vitest runner) over every workspace package's `src/` (tests excluded); break threshold 80%. `pnpm mutation` (full: L2/L3 nightly), `pnpm mutation:changed [base]` (only source files changed against `base`, default `origin/main`: L1) |
| `architecture/` | (next) dependency-cruiser and ArchUnitTS rules R1–R12 |

## Changing a rule (humans only)
1. Start the agent session with `TERUN_GOVERNANCE_UNLOCK=1` set in its environment, or edit by hand.
   An agent cannot set this variable for its own process.
2. Open a PR; a code owner must approve it. CI evaluates it with the rules of the target branch.

## Sensitive terms (public repository)
Keep real names, companies, customers, suppliers and addresses in `.git/info/sensitive-terms`
(one per line, never committed; in a git worktree the file of the main checkout is used) and in the CI secret `TERUN_SENSITIVE_TERMS`. Matches are reported
by file and line only.

## How the guard reads shell commands
Each command line is split into simple commands (including `$(...)` and heredocs). Every command must be in the
command allowlist (`COMMANDS` in `agent-guard/core.mjs`; a human extends it), and is then judged by its purpose:

| Purpose | Allowed |
|---------|---------|
| Inspection | read-only commands (`cat`, `grep`, `git diff`, `node --test`, `pnpm check`, `node governance/sensitive-scan.mjs`, ...); they may read protected paths |
| Version control | listed git subcommands only; `commit` without skipping hooks; `push` with listed options and an explicit destination branch, never forced, never to `main`, `master`, `beta`, `stable` |
| GitHub | anything except merging, submitting reviews and administration: `gh pr merge/review`; non-GET calls to `pulls/N/merge`, `pulls/N/reviews`, `auto_merge`, repository settings, branch protection, rulesets, collaborators, environments, hooks, Actions permissions and secrets; `gh secret/variable/ruleset` changes, `gh repo edit/delete/rename/archive`, `gh auth` other than `status`; `curl`/`wget` to `api.github.com` with credentials |
| Anything else in the allowlist | allowed when it does not write to a protected path |

Text is not a path: commit messages, quoted option values of `git` and `gh`, and heredoc bodies may
mention protected paths. Code given to an interpreter (`node -e`, `python3 - <<EOF`, `bash -c`) is code:
it may not mention protected paths or bypasses.

## Limits
Local hooks stop accidents and well-meant shortcuts; a determined process could evade them. Known gaps:
- paths built from variables or partial globs (`p=gover; touch ${p}nance/x`, `rm gov*/x`);
- scripts written to an unprotected file and then run (`bash x.sh`, `node x.mjs`), and allowlisted tools that write
  protected files on their own (`git config`, formatters run on the whole repository); package managers are
  read as writing the `package.json` of their directory (`pkg set`, `add`, `remove`, `-w`, `-C`);
- git worktrees: their hooks live in the common git directory, outside the worktree, so they are not protected paths
  there. The guarantees are server-side: CI with target-branch rules, code owners, protected `main`.
