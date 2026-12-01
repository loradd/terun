# Governance

Rules that keep humans in control. Everything under this folder is **protected**: agents are
blocked from changing it locally, and CI requires a code owner for any change.

| File | Purpose |
|------|---------|
| `protected-paths.json` | Paths agents cannot modify; unlock variable; denylist location |
| `agent-guard/core.mjs` | Pure decision logic (protected paths, bypass commands, sensitive terms) |
| `agent-guard/pre-tool-use.mjs` | Claude Code `PreToolUse` hook (exit 2 = blocked) |
| `agent-guard/stop-check.mjs` | Claude Code `Stop` hook: the agent cannot finish while `pnpm check` fails |
| `commit-scopes.mjs` | Allowed commit scopes: capability folders under `openspec/` plus `ci`, `deps`, `governance`, `release`, `docs`, `repo` |
| `commitlint.config.mjs` | Conventional Commits rules for commit messages and PR titles (`pnpm commit:lint`) |
| `../lefthook.yml` | Git hooks (L0): pre-commit spec validation, governance tests, sensitive terms, gitleaks if installed; commit-msg lint |
| `sensitive-scan.mjs` | Scans added diff lines for denylisted terms (L0 staged, L1 against the base branch) |
| `architecture/` | (next) dependency-cruiser and ArchUnitTS rules R1–R12 |

## Changing a rule (humans only)
1. Start the agent session with `TERUN_GOVERNANCE_UNLOCK=1` set in its environment, or edit by hand.
   An agent cannot set this variable for its own process.
2. Open a PR; a code owner must approve it. CI evaluates it with the rules of the target branch.

## Sensitive terms (public repository)
Keep real names, companies, customers, suppliers and addresses in `.git/info/sensitive-terms`
(one per line, never committed) and in the CI secret `TERUN_SENSITIVE_TERMS`. Matches are reported
by file and line only.

## Limits
Local hooks stop accidents and well-meant shortcuts; a determined process could evade shell
heuristics. The guarantees are server-side: CI with target-branch rules, code owners, protected `main`.
