# Governance

Rules that keep humans in control. Everything under this folder is **protected**: agents are
blocked from changing it locally, and CI requires a code owner for any change.

| File | Purpose |
|------|---------|
| `protected-paths.json` | Paths agents cannot modify (rules, agent configuration, pipelines, root `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.nvmrc`, `.git/hooks`, `.git/config`); unlock variable; denylist location |
| `agent-guard/core.mjs` | Pure decision logic (protected paths, bypass commands, sensitive terms) |
| `agent-guard/shell.mjs` | Shell lexer: splits a command into simple commands, words, redirections and heredoc text |
| `agent-guard/pre-tool-use.mjs` | Claude Code `PreToolUse` hook (exit 2 = blocked) |
| `agent-guard/stop-check.mjs` | Claude Code `Stop` hook: the agent cannot finish while `pnpm check` fails |
| `sensitive-scan.mjs` | Scans added diff lines for denylisted terms (L0 staged, L1 against the base branch) |
| `architecture/` | (next) dependency-cruiser and ArchUnitTS rules R1–R12 |

## Changing a rule (humans only)
1. Start the agent session with `TERUN_GOVERNANCE_UNLOCK=1` set in its environment, or edit by hand.
   An agent cannot set this variable for its own process.
2. Open a PR; a code owner must approve it. CI evaluates it with the rules of the target branch.

## Sensitive terms (public repository)
Keep real names, companies, customers, suppliers and addresses in `.git/info/sensitive-terms`
(one per line, never committed; in a git worktree the file of the main checkout is used) and in the CI secret `TERUN_SENSITIVE_TERMS`. Matches are reported
by file and line only.

## Limits
Local hooks stop accidents and well-meant shortcuts; a determined process could evade shell
heuristics. The guarantees are server-side: CI with target-branch rules, code owners, protected `main`.
