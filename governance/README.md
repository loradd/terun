# Governance

Rules that keep humans in control. Everything under this folder is **protected**: agents are
blocked from changing it locally, and CI requires a code owner for any change.

| File | Purpose |
|------|---------|
| `protected-paths.json` | Paths agents cannot modify; unlock variable; denylist location |
| `agent-guard/core.mjs` | Pure decision logic: protected paths, allowlists per purpose, sensitive terms |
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
(one per line, never committed) and in the CI secret `TERUN_SENSITIVE_TERMS`. Matches are reported
by file and line only.

## How the guard reads shell commands
Each command line is split into simple commands (including `$(...)` and heredocs), and each is judged
by its purpose, from an allowlist:

| Purpose | Allowed |
|---------|---------|
| Inspection | read-only commands (`cat`, `grep`, `git diff`, `node --test`, `pnpm check`, `node governance/sensitive-scan.mjs`, ...); they may read protected paths |
| Version control | listed git subcommands only; `commit` without skipping hooks; `push` with listed options, never forced, never to `main`, `master`, `beta`, `stable` |
| GitHub | anything that does not merge or submit a review (`gh pr merge/review`, non-GET calls to `pulls/N/merge`, `pulls/N/reviews`, `auto_merge`, merge mutations) |
| Anything else | allowed when it does not write to a protected path |

Text is not a path: commit messages, quoted option values of `git` and `gh`, and heredoc bodies may
mention protected paths. Code given to an interpreter (`node -e`, `python3 - <<EOF`, `bash -c`) is code:
it may not mention protected paths or bypasses.

## Limits
Local hooks stop accidents and well-meant shortcuts; a determined process could evade them
(scripts in files, aliases, unknown variables, unlisted globs). The guarantees are server-side: CI with target-branch rules, code owners, protected `main`.
